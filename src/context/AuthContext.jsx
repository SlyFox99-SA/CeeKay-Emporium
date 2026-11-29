/* eslint-disable react-hooks/set-state-in-effect */
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getProfile as getLocalProfile, saveProfile as saveLocalProfile } from '../services/customerService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hasProfilePhoneCol, setHasProfilePhoneCol] = useState(null);

  const fetchProfile = async (userId) => {
    if (!userId) {
      setProfile(null);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
      if (error) throw error;
      if (data && hasProfilePhoneCol === null) {
        setHasProfilePhoneCol(Object.prototype.hasOwnProperty.call(data, 'phone'));
      }
      setProfile(data || {});
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      setProfile({});
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id).then(() => setLoading(false));
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);

      if (session?.user) {
        fetchProfile(session.user.id).then(() => setLoading(false));
      } else {
        setProfile(null);
        setLoading(false);
      }

      if (event === 'PASSWORD_RECOVERY') {
        window.location.hash = '/admin/reset-password';
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    const returnUrl = typeof window !== 'undefined' ? window.location.href : undefined;
    return await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: returnUrl,
        queryParams: { prompt: 'select_account' },
      },
    });
  };

  const signInWithEmail = async (email) => {
    return await supabase.auth.signInWithOtp({ email });
  };

  const verifyOtp = async (email, token) => {
    return await supabase.auth.verifyOtp({ email, token, type: 'email' });
  };

  const saveCustomerDetails = async ({ name, phone }) => {
    const cleanName = (name || '').trim();
    const cleanPhone = (phone || '').trim();
    const existingLocal = getLocalProfile() || {};
    const mergedLocal = {
      ...existingLocal,
      ...(cleanName ? { name: cleanName } : {}),
      ...(cleanPhone ? { phone: cleanPhone } : {}),
    };
    saveLocalProfile(mergedLocal);

    if (user?.id) {
      const nextLocalProfile = { ...(profile || {}), ...mergedLocal };
      if (cleanName) nextLocalProfile.full_name = cleanName;
      if (cleanPhone) nextLocalProfile.phone = cleanPhone;
      setProfile(nextLocalProfile);

      try {
        const metaUpdates = {};
        if (cleanName) metaUpdates.full_name = cleanName;
        if (cleanPhone) metaUpdates.phone = cleanPhone;
        if (Object.keys(metaUpdates).length > 0) {
          await supabase.auth.updateUser({ data: metaUpdates });
        }
      } catch {
        /* ignore metadata update issues */
      }

      try {
        const dbRow = { id: user.id };
        if (cleanName) dbRow.full_name = cleanName;
        if (cleanPhone && hasProfilePhoneCol !== false) {
          dbRow.phone = cleanPhone;
        }
        if (Object.keys(dbRow).length > 1) {
          const { data, error } = await supabase
            .from('profiles')
            .upsert(dbRow, { onConflict: 'id' })
            .select()
            .maybeSingle();
          if (!error && data) {
            setHasProfilePhoneCol(Object.prototype.hasOwnProperty.call(data, 'phone'));
            setProfile((prev) => ({ ...mergedLocal, ...(prev || {}), ...data }));
          }
        }
      } catch {
        /* local storage + metadata remain saved */
      }
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        signInWithGoogle,
        signInWithEmail,
        verifyOtp,
        saveCustomerDetails,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
