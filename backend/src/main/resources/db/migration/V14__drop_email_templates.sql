-- Transactional emails render from classpath Thymeleaf templates
-- (resources/templates/email/) since PR #58, and admin editing was removed.
-- Nothing reads this table anymore; its content lives on in those files.
DROP TABLE email_templates;
