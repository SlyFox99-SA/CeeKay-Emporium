/* eslint-disable react-hooks/set-state-in-effect */
import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, getDeviceId } from '../lib/supabase';
import { getProfile as getLocalProfile, saveProfile as saveLocalProfile } from '../services/customerService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const claimGuestOrders = async (userId) => {
    const deviceId = getDeviceId();
    if (!userId || !deviceId) return;
    try {
      await supabase
        .from('orders')
        .update({ user_id: userId })
        .eq('device_id', deviceId)
        .is('user_id', null);
    } catch {
      /* ignore if RLS blocks or no guest orders */
    }
  };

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
      setProfile(data);
    } catch (err) {
      console.error('Failed to fetch profile:', err);
      setProfile(null);
    }
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.user) {
        claimGuestOrders(session.user.id);
        fetchProfile(session.user.id);
      } else {
        setLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);

      if (session?.user) {
        claimGuestOrders(session.user.id);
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

  useEffect(() => {
    if (user && profile !== null) setLoading(false);
  }, [user, profile]);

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
      const updates = {};
      if (cleanName) updates.full_name = cleanName;
      if (cleanPhone) updates.phone = cleanPhone;

      if (Object.keys(updates).length > 0) {
        const { data, error } = await supabase
          .from('profiles')
          .update(updates)
          .eq('id', user.id)
          .select()
          .maybeSingle();

        if (!error && data) {
          setProfile(data);
        } else if (!error) {
          setProfile((prev) => ({ ...(prev || {}), ...updates }));
        }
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
