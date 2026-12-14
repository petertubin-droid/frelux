-- ==========================================================================
-- Migration: 20261214090000_calculator_type_steel_framing.sql
-- The steel framing calculator saves its wall runs, sections and options as a
-- template family of its own. The check constraint has to accept the value or
-- every template it saves would be rejected by the database.
-- ==========================================================================

ALTER TABLE public.calculator_templates
  DROP CONSTRAINT IF EXISTS calculator_templates_calculator_type_check;

ALTER TABLE public.calculator_templates
  ADD CONSTRAINT calculator_templates_calculator_type_check
  CHECK (calculator_type = ANY (ARRAY[
    'paint','tile','pop','screeding','build_to_roof','icf','eifs','tv_console',
    'plaster','concrete','steel_framing'
  ]::text[]));
