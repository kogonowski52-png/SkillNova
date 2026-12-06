\getenv lab_password POSTGRES_PASSWORD
ALTER ROLE postgres PASSWORD :'lab_password';
ALTER ROLE authenticator PASSWORD :'lab_password';
ALTER ROLE supabase_auth_admin PASSWORD :'lab_password';
ALTER ROLE supabase_storage_admin PASSWORD :'lab_password';
