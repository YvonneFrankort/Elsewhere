import { supabase } from "../lib/supabase";
import { claimLocalDataForAccount } from "../map/memory/data/memoryDatabase";

export async function signInWithEmail(
  email: string,
  password: string
) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    throw error;
  }

  if (!data.user) {
    throw new Error("Supabase did not return a signed-in user.");
  }

  try {
    await claimLocalDataForAccount(
      data.user.id,
      new Date().toISOString()
    );
  } catch (claimError) {
    // Do not leave a session active if local account protection fails.
    await supabase.auth.signOut();
    throw claimError;
  }

  return data;
}

export async function signUpWithEmail(
  email: string,
  password: string
) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: window.location.origin,
    },
  });

  if (error) {
    throw error;
  }

  return data;
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    throw error;
  }
}


export async function requestPasswordReset(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(
    email,
    {
      redirectTo: window.location.origin,
    }
  );

  if (error) {
    throw error;
  }
}

export async function changePassword(
  currentPassword: string,
  newPassword: string
) {
  const { error } = await supabase.auth.updateUser({
    current_password: currentPassword,
    password: newPassword,
  });

  if (error) {
    throw error;
  }
}

export async function completePasswordRecovery(
  newPassword: string
) {
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    throw error;
  }
}
