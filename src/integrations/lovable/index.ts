import { supabase } from "../supabase/client";

const providerMap = {
  google: "google",
  apple: "apple",
  microsoft: "azure",
} as const;

export const lovable = {
  auth: {
    signInWithOAuth: async (
      provider: keyof typeof providerMap
    ) => {
      return supabase.auth.signInWithOAuth({
        provider: providerMap[provider],
        options: {
          redirectTo: window.location.origin,
        },
      });
    },
  },
};