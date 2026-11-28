const htmlEntities: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => htmlEntities[character]);
}

export function formatAuthEmail(name: string, url: string, action: string) {
  return {
    subject: `${action} | Hwink Trello`,
    text: `Hi ${name},\n\n${action}: ${url}\n\nIf you did not request this, you can ignore this email.\n\nHwink Trello`,
    html: `<p>Hi ${escapeHtml(name)},</p>
<p><a href="${escapeHtml(url)}">${action}</a></p>
<p>If you did not request this, you can ignore this email.</p>
<p>Hwink Trello</p>`,
  };
}
