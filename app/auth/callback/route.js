import {NextResponse} from 'next/server';
import {authClient} from '../../../lib/supabase.js';
import {createSession} from '../../../lib/session.js';
import {logWorkspaceFailure} from '../../../lib/workspace-errors.mjs';
export async function GET(request) {
  const base=process.env.APP_URL||new URL(request.url).origin;
  const code=new URL(request.url).searchParams.get('code');
  try {
    if(!code)throw new Error('Missing code');
    const auth=await authClient();
    const {error}=await auth.auth.exchangeCodeForSession(code);
    if(error)throw error;
    await createSession({mode:'google'});
    return NextResponse.redirect(new URL('/',base));
  }catch(error){logWorkspaceFailure('oauth_callback',error);return NextResponse.redirect(new URL('/?auth=failed',base));}
}
