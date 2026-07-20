import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { jwt, bearer } from "better-auth/plugins";
import { MongoClient } from "mongodb";

/**
 * better-auth needs a raw MongoDB `Db` instance (native driver), which is
 * separate from the Mongoose connection used for our app models
 * (Plant, Review, Identification). Both point at the same database.
 */
const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db("plant-pal");

export const auth = betterAuth({
  database: mongodbAdapter(db),

  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL || "http://localhost:5000",

  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
    minPasswordLength: 8,
  },

  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    },
  },

  user: {
    additionalFields: {
      role: {
        type: "string",
        defaultValue: "user",
        input: false, // clients can't set their own role
      },
    },
  },

  plugins: [
    // Issues short-lived JWTs (+ exposes JWKS) so the frontend can send
    // `Authorization: Bearer <token>` instead of relying only on cookies.
    jwt({
      jwt: {
        expirationTime: "15m",
      },
    }),
    // Lets a bearer token be used in place of the session cookie when
    // calling auth.api.getSession() — makes requireAuth work either way.
    bearer(),
  ],

  trustedOrigins: [process.env.CLIENT_URL || "http://localhost:3000"],

  advanced: {
    crossSubDomainCookies: {
      enabled: false,
    },
    /**
     * In production the frontend (Vercel) and backend (Render) live on
     * different domains, so EVERY better-auth cookie — including the
     * short-lived OAuth "state" cookie used only during the Google
     * sign-in round trip — must be SameSite=None; Secure, or the browser
     * won't send it back on the callback and you get `state_mismatch`.
     * In local development (http) we fall back to Lax so the browser
     * still accepts them (Secure cookies are rejected over plain http).
     */
    cookiePrefix: "plantpal",
    defaultCookieAttributes: {
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    },
  },
});

export type Auth = typeof auth;
