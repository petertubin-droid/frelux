-- Close the two ICF/EIFS gaps left open on 2026-11-19.
--
-- GB eifs-primer now carries a published retail price. K-Rend R7 acrylic is the
-- primer specified under the K Rend basecoat already priced for GB, and Direct
-- Building Products lists the 5 litre container at GBP 59.99 ex VAT. The
-- container holds 5 kg, so the role's per-kg figure is GBP 12.00.
--
-- AU icf-concrete now carries a published supply price. Cheap Concrete Supplies
-- lists 25 MPa ready-mix at AUD 290.90 to 303.00 per m3 including GST across
-- two product options; the 25/20/80 pump mix used for walls is the AUD 303.00
-- line. The figure is recorded at the upper end rather than blended, and the
-- GST basis is stated because it is the supplier's published basis.
--
-- AU icf-form-block stays unpriced on purpose. Every Australian ICF supplier
-- checked (FormPro, EcoBlock, ZEGO) prices the block from plans or a quote and
-- publishes no rate, so the material is registered as a search source and the
-- role names the line without asserting a figure. A forum anecdote of AUD 40
-- per m2 was found and deliberately not used: it is not a supplier listing.
--
-- Rollback: rollback/20261203052000_icf_eifs_gap_close_rollback.sql

-- ---------------------------------------------------------------- materials
INSERT INTO public.estimation_materials
  (name, slug, category, description, notes, effective_date, is_active, sort_order, last_updated_via)
VALUES
  ('Ready-mix concrete 25 MPa (AU)', 'au-icf-concrete', 'concrete',
   'Ready-mix concrete filling the ICF core; 25 MPa is the class used for residential ICF walls in Australia.',
   'AUD 303.00/m3 incl GST for the 25/20/80 pump mix (Cheap Concrete Supplies product menu, read 2026-11-29). The same menu lists AUD 290.90 for a reduced-line mix; the pump mix is the one used for walls.',
   '2026-11-29', true, 227, 'manual'),
  ('ICF EPS form block (AU, candidate discovery)', 'au-icf-form-block', 'formwork',
   'Straight ICF form block, priced per m2 of form face. No Australian supplier publishes a rate.',
   'No price: FormPro, EcoBlock and ZEGO all price from plans or a quote, so the scanner stages candidates and no figure is asserted (2026-12-03).',
   '2026-12-03', true, 228, 'manual')
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  category = EXCLUDED.category,
  description = EXCLUDED.description,
  notes = EXCLUDED.notes,
  effective_date = EXCLUDED.effective_date,
  is_active = true,
  updated_at = now();

UPDATE public.estimation_materials
SET description = 'K-Rend R7 acrylic primer applied to difficult substrates before the EIFS basecoat.',
    notes = 'GBP 12.00/kg, converted from GBP 59.99 ex VAT per 5 L container (5 kg) at Direct Building Products, read 2026-12-03.',
    effective_date = '2026-12-03',
    updated_at = now()
WHERE slug = 'gb-eifs-primer';

-- ------------------------------------------------------------------ prices
INSERT INTO public.estimation_prices
  (price_type, ref_id, price, currency, effective_date, notes, is_active,
   price_source, scan_confidence, market, origin, price_kind, verification_status,
   supplier_name, sale_unit, source_url, supporting_submissions, promoted_at)
SELECT 'material', m.id, v.price, v.currency, v.effective_date::date, v.notes, true,
       v.price_source, v.scan_confidence, v.market, v.origin, 'retail', 'promoted',
       v.supplier_name, v.sale_unit, v.source_url, 1, now()
FROM (VALUES
  ('au-icf-concrete', 303.00::numeric, 'AUD', '2026-11-29',
   'AUD 303.00/m3 incl GST, 25 MPa 25/20/80 pump mix; the supplier menu also lists AUD 290.90 for a reduced-line mix.',
   'rate library citing the supplier menu', 'low', 'AU', 'scan',
   'Cheap Concrete Supplies', 'm3',
   'https://vaultix.com.au/rates/concrete-price-per-m3/'),
  ('gb-eifs-primer', 12.00::numeric, 'GBP', '2026-12-03',
   'GBP 12.00/kg from GBP 59.99 ex VAT per 5 L (5 kg) container.',
   'retailer', 'manual', 'GB', 'manual',
   'Direct Building Products', '5 L',
   'https://directbuildingproducts.co.uk/k-rend-r7-acrylic-bonding-aid-5ltr')
) AS v(slug, price, currency, effective_date, notes, price_source, scan_confidence,
       market, origin, supplier_name, sale_unit, source_url)
JOIN public.estimation_materials m ON m.slug = v.slug
WHERE NOT EXISTS (
  SELECT 1 FROM public.estimation_prices p
  WHERE p.ref_id = m.id AND p.market = v.market AND p.is_active
);

-- ------------------------------------------------------------------- roles
INSERT INTO public.market_material_roles
  (market, role, material_slug, display_name, unit_label, notes, is_active, sort_order)
VALUES
  ('AU', 'icf-concrete', 'au-icf-concrete', 'Ready-mix concrete 25 MPa (AU)', 'm³',
   'Priced per cubic metre including GST as the supplier publishes it.', true, 230),
  ('AU', 'icf-form-block', 'au-icf-form-block', 'ICF EPS form block (AU)', 'm²',
   'No Australian supplier publishes a block price, so this line stays quantity only until one does.', true, 231),
  ('GB', 'eifs-primer', 'gb-eifs-primer', 'K-Rend R7 acrylic primer (5 L)', 'kg',
   'Priced per kg from the 5 L container, which holds 5 kg.', true, 232)
ON CONFLICT (market, role) DO UPDATE SET
  material_slug = EXCLUDED.material_slug,
  display_name = EXCLUDED.display_name,
  unit_label = EXCLUDED.unit_label,
  notes = EXCLUDED.notes,
  is_active = true,
  updated_at = now();
