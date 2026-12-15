import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const ROLES = ['admin', 'user'];

// Admin-only account management. The role check runs here on the server, so a
// Normal User calling this endpoint directly (or faking UI state) is refused —
// hiding buttons in the app is never the only protection.
//
// Role changes and account removal run through the service role because the
// platform refuses a role update from an app-user token.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    const caller = await base44.auth
      .me()
      .catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!caller) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (caller.role !== 'admin') {
      return Response.json(
        { error: 'You do not have permission to access this feature.' },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { action, user_id: userId, role } = body || {};
    if (!action || !userId) {
      return Response.json({ error: 'action and user_id are required' }, { status: 400 });
    }
    if (userId === caller.id) {
      return Response.json(
        { error: 'You cannot change or remove your own account here.' },
        { status: 400 }
      );
    }

    const target = await base44.asServiceRole.entities.User
      .get(userId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!target) return Response.json({ error: 'Member not found' }, { status: 404 });

    if (action === 'set_role') {
      if (!ROLES.includes(role)) {
        return Response.json({ error: 'role must be admin or user' }, { status: 400 });
      }
      if (target.role === role) return Response.json({ ok: true, role });

      if (target.role === 'admin') {
        const result = await base44.asServiceRole.entities.User.filter({ role: 'admin' });
        const admins = Array.isArray(result) ? result : result?.items || [];
        if (admins.length <= 1) {
          return Response.json({ error: 'At least one Admin must remain.' }, { status: 400 });
        }
      }

      await base44.asServiceRole.entities.User.update(userId, { role });
      return Response.json({ ok: true, role });
    }

    if (action === 'delete_user') {
      if (target.role === 'admin') {
        return Response.json({ error: 'Admin accounts are protected.' }, { status: 400 });
      }
      // Removes only the login account; events, contributions and expenses stay.
      await base44.asServiceRole.entities.User.delete(userId);
      return Response.json({ ok: true });
    }

    return Response.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}