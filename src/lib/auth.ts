import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { getCachedUserRole } from './sheets-cache'
import { appendAuditLog } from './google-sheets'

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],

  // Keep session alive for 30 days, refresh JWT every 24h
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
    updateAge: 24 * 60 * 60,   // refresh token once per day
  },

  callbacks: {
    async jwt({ token, account }) {
      // On first sign-in: fetch role + log the login
      if (account && token.email) {
        token.role = await getCachedUserRole(token.email)

        // Fire-and-forget audit log — don't block sign-in if it fails
        appendAuditLog({
          userEmail: token.email,
          action: 'LOGIN',
          targetId: '',
          fieldChanged: '',
          oldValue: '',
          newValue: '',
          notes: `Signed in via Google`,
        }).catch(() => {})
      }
      return token
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.role = token.role ?? 'engineer'
      }
      return session
    },
  },

  pages: {
    signIn: '/login',
    error: '/login',
  },
}
