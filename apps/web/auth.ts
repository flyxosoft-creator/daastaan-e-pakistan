import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';

const GOOGLE_CLIENT_ID =
  process.env.GOOGLE_CLIENT_ID || process.env.AUTH_GOOGLE_ID || '';

const GOOGLE_CLIENT_SECRET =
  process.env.GOOGLE_CLIENT_SECRET || process.env.AUTH_GOOGLE_SECRET || '';

const API_BASE_URL =
  process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || '';

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Google({
      clientId: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
    }),
  ],
  pages: {
    signIn: '/login',
    error: '/login',
  },
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id;
      }

      if (account?.provider === 'google' && user?.email && API_BASE_URL) {
        try {
          const syncRes = await fetch(`${API_BASE_URL}/auth/google/sync`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(process.env.INTERNAL_API_SECRET
                ? { 'x-internal-auth': process.env.INTERNAL_API_SECRET }
                : {}),
            },
            body: JSON.stringify({
              googleId: account.providerAccountId,
              email: user.email,
              name: user.name || 'Daastaan Traveller',
              avatarUrl: user.image || undefined,
            }),
          });

          if (syncRes.ok) {
            const payload = await syncRes.json();
            const synced = payload?.data || payload;
            if (synced?.user?.id) {
              token.backendUserId = synced.user.id;
              token.referralCode = synced.user.referralCode;
            }
            if (synced?.accessToken) {
              token.apiAccessToken = synced.accessToken;
            }
          }
        } catch (err) {
          console.error('[NextAuth Google Sync] Failed to sync with backend API:', err);
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session?.user) {
        session.user.id = (token.backendUserId as string) || token.sub || '';
        if (token.referralCode) {
          (session.user as any).referralCode = token.referralCode;
        }
      }
      if (token.apiAccessToken) {
        (session as any).apiAccessToken = token.apiAccessToken;
      }
      return session;
    },
  },
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
});
