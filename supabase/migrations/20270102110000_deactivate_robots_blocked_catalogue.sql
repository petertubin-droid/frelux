-- =========================================================
-- 20270102110000_deactivate_robots_blocked_catalogue.sql
--
-- During the live production scan on 2027-01-02,
-- Sheet Materials Wholesale (GB) returned disallowed by
-- robots.txt. Deactivate it cleanly so FRELUX honors
-- robots.txt on every scheduled run.
-- =========================================================

update public.price_scan_sources
   set is_active = false,
       access_status = 'blocked',
       access_notes = 'Disallowed by robots.txt during live scan verification 2027-01-02; deactivated to honor robots.txt.',
       updated_at = now()
 where product_url = 'https://www.sheetmaterialswholesale.co.uk/wp-json/wc/store/products?per_page=100';
