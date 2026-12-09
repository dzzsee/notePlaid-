/** Blocks requests without the app's shared key, so a public server URL can't spend the NVIDIA quota. */
export function rejectUnknownClient(request: Request): Response | null {
  const expected = process.env.APP_KEY;
  // shortcut: with no APP_KEY set the routes stay open (local dev); set it before exposing the server.
  if (!expected) return null;
  if (request.headers.get('x-app-key') === expected) return null;
  return Response.json({ error: 'Unauthorized.' }, { status: 401 });
}
