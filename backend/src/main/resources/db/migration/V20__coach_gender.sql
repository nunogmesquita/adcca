-- Treinador or Treinadora. Required for new coaches by the API; existing ones stay empty until set.
ALTER TABLE coaches ADD COLUMN gender character varying(1);
ALTER TABLE coaches ADD CONSTRAINT coaches_gender_check CHECK (gender IN ('M', 'F'));
