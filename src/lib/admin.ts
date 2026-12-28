interface IdentityLike {
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
  app_metadata?: Record<string, unknown> | null;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function isNotificationAdmin(user: IdentityLike | null | undefined): boolean {
  if (!user) return false;

  const metadataName = normalizeText(
    String(user.user_metadata?.full_name || user.user_metadata?.name || '')
  );

  return metadataName.includes('gabriel') && metadataName.includes('nabarro');
}
