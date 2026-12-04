-- ==========================================================================
-- Migration: 20261204193000_calculator_types_plaster_concrete.sql
-- Plaster and concrete are measured calculators that already save their own
-- form state, but they could not own a template family because the check
-- constraint did not accept the values. Every template they save would have
-- been rejected by the database, so the shared template loader could not be
-- wired to them at all.
-- ==========================================================================

ALTER TABLE public.calculator_templates
  DROP CONSTRAINT IF EXISTS calculator_templates_calculator_type_check;

ALTER TABLE public.calculator_templates
  ADD CONSTRAINT calculator_templates_calculator_type_check
  CHECK (calculator_type = ANY (ARRAY[
    'paint','tile','pop','screeding','build_to_roof','icf','eifs','tv_console',
    'plaster','concrete'
  ]::text[]));
