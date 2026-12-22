from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "Google Maps AI — FastAPI Backend"
    environment: str = "development"
    database_url: str = "postgresql+psycopg://postgres:postgres@localhost:5432/google_maps_ai"
    jwt_secret_key: str = "CHANGE_ME_USE_SECURE_RANDOM_SECRET"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    gemini_api_key: str = ""
    google_maps_api_key: str = ""
    maps_mcp_endpoint: str = "https://mapstools.googleapis.com/mcp"
    allowed_origins: list[str] = ["http://localhost:3000"]


settings = Settings()
