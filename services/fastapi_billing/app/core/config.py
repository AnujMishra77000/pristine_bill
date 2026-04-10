from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_name: str = "PristineBio Pharma Billing Center"
    environment: str = "local"

    postgres_host: str = "postgres"
    postgres_port: int = 5432
    postgres_db: str = "pristine_billing"
    postgres_user: str = "postgres"
    postgres_password: str = "postgres"

    redis_host: str = "redis"
    redis_port: int = 6379
    redis_db: int = 0

    cors_origins: list[str] = ["http://localhost:5173"]

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+asyncpg://{self.postgres_user}:{self.postgres_password}"
            f"@{self.postgres_host}:{self.postgres_port}/{self.postgres_db}"
        )

    @property
    def redis_url(self) -> str:
        return f"redis://{self.redis_host}:{self.redis_port}/{self.redis_db}"


settings = Settings()
