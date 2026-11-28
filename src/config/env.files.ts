export function getEnvFilePaths(): string[] {
  if (process.env.NODE_ENV === 'test') {
    return [];
  }

  return [
    process.env.NODE_ENV === 'production' ? '.env.prod' : '.env.dev',
    '.env',
  ];
}
