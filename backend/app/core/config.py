from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    project_name: str = "NyumbaLink API"
    api_v1_prefix: str = "/api/v1"
    environment: str = "development"
    frontend_url: str = "http://localhost:3000"
    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = ""
    mpesa_env: str = "sandbox"
    mpesa_consumer_key: str = ""
    mpesa_consumer_secret: str = ""
    mpesa_shortcode: str = ""
    mpesa_passkey: str = ""
    mpesa_callback_url: str = ""
    # PayHero (https://docs.payhero.co.ke). Keep payhero_enabled false until credentials and callbacks are tested.
    payhero_enabled: bool = False
    payhero_auth_token: str = ""
    payhero_platform_channel_id: int = 0
    payhero_callback_base: str = ""
    payhero_callback_secret: str = ""
    # Landlords with commissions unpaid for longer than this cannot submit new listings.
    commission_grace_days: int = 14

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
