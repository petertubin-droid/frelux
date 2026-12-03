-- Formwork area role, priced from each market's own formwork.
--
-- The temporary works engine returns formwork contact area in square metres,
-- and twenty one markets already price formwork per square metre. The role
-- points at that market's own row, so a formwork takeoff can be costed without
-- a new figure or a currency conversion. Scaffold members stay quantity only
-- until a market prices tube, board and fittings.
--
-- Rollback: rollback/20261202230000_formwork_area_role_rollback.sql

INSERT INTO public.market_material_roles
  (market, role, material_slug, display_name, unit_label, notes, is_active, sort_order)
VALUES
  ('AE', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, AE)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 600),
  ('AU', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, AU)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 601),
  ('BR', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, BR)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 602),
  ('CA', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, CA)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 603),
  ('CN', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, CN)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 604),
  ('DE', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, DE)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 605),
  ('FR', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, FR)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 606),
  ('GB', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, GB)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 607),
  ('GH', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, GH)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 608),
  ('ID', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, ID)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 609),
  ('IN', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, IN)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 610),
  ('IT', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, IT)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 611),
  ('JP', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, JP)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 612),
  ('KE', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, KE)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 613),
  ('KR', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, KR)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 614),
  ('MX', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, MX)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 615),
  ('NG', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, NG)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 616),
  ('NL', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, NL)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 617),
  ('SA', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, SA)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 618),
  ('US', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, US)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 619),
  ('ZA', 'formwork-area', 'formwork-per-m2', 'Formwork (plywood and nails, ZA)', 'm2',
   'Temporary works role mapped to this market''s own priced formwork area. No new figure is introduced.', true, 620)
ON CONFLICT (market, role) DO UPDATE SET
  material_slug = EXCLUDED.material_slug,
  display_name = EXCLUDED.display_name,
  unit_label = EXCLUDED.unit_label,
  notes = EXCLUDED.notes,
  is_active = true,
  updated_at = now();
