import { NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { getCachedUserRole } from './sheets-cache'

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
  ],
  callbacks: {
    async jwt({ token, account }) {
      // On first sign-in, fetch and attach role
      if (account && token.email) {
        token.role = await getCachedUserRole(token.email)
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
