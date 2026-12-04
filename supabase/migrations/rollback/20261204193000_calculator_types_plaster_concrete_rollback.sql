-- Rollback for 20261204193000_calculator_types_plaster_concrete.sql.
-- Removing the values fails if rows already use them, which is the correct
-- behaviour: delete or re-type those templates first.
ALTER TABLE public.calculator_templates
  DROP CONSTRAINT IF EXISTS calculator_templates_calculator_type_check;

ALTER TABLE public.calculator_templates
  ADD CONSTRAINT calculator_templates_calculator_type_check
  CHECK (calculator_type = ANY (ARRAY[
    'paint','tile','pop','screeding','build_to_roof','icf','eifs','tv_console'
  ]::text[]));
