
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { supabase } from "./supabase";
import { matchesCallback } from "./oauth-callback";

WebBrowser.maybeCompleteAuthSession();

// Generate the mobile callback URL
export const redirectTo = Linking.createURL("auth/callback");

console.log("[OAuth] Redirect URL:", redirectTo);

export async function socialLogin(
  provider: "google" | "facebook"
) {
  try {
    console.log("[OAuth] Starting login:", provider);
    console.log("[OAuth] Redirect URL:", redirectTo);

    // Step 1: Request OAuth login from Supabase
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        ...(provider === "facebook"
          ? { scopes: "email" }
          : {}),
      },
    });

    if (error) {
      console.error("[OAuth] Supabase error:", error.message);
      throw error;
    }

    if (!data.url) {
      throw new Error(
        "Supabase did not return a login URL."
      );
    }

    console.log("[OAuth] Opening login browser...");

    // Step 2: Open Google/Facebook authentication
    const result = await WebBrowser.openAuthSessionAsync(
      data.url,
      redirectTo
    );

    console.log("[OAuth] Browser result:", result.type);

    if (result.type !== "success") {
      console.warn(
        "[OAuth] Browser did not complete authentication:",
        result.type
      );
      return false;
    }

    console.log("[OAuth] Browser returned to app");

    // Step 3: Validate callback
    if (!matchesCallback(result.url, redirectTo)) {
      throw new Error(
        "Unexpected login return URL. Check the mobile redirect configuration."
      );
    }

    const returned = new URL(result.url);

    const providerError =
      returned.searchParams.get("error_description") ||
      returned.searchParams.get("error");

    if (providerError) {
      throw new Error(providerError);
    }

    // Step 4: Retrieve authorization code
    const code = returned.searchParams.get("code");

    if (!code) {
      throw new Error(
        "No login code returned. Check the Supabase redirect allowlist."
      );
    }

    console.log("[OAuth] Authorization code received");

    // Step 5: Exchange code for a Supabase session
    const flowId = returned.searchParams.get("sb_flow_id");

    const { error: exchangeError } =
      await supabase.auth.exchangeCodeForSession(
        code,
        flowId ? { flowId } : undefined
      );

    if (exchangeError) {
      console.error(
        "[OAuth] Session exchange failed:",
        exchangeError.message
      );
      throw exchangeError;
    }

    console.log("[OAuth] Login successful!");

    return true;
  } catch (error) {
    console.error("[OAuth] Login failed:", error);
    throw error;
  }
}
