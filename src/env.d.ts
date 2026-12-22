/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_WISHES_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
