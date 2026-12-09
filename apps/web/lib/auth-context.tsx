'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { signIn as nextAuthSignIn, signOut as nextAuthSignOut, useSession } from 'next-auth/react';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phone?: string;
  country?: string;
  referralCode: string;
  walletCreditPkr: number;
  emailVerified: boolean;
  emergencyContact?: {
    name: string;
    relationship: string;
    phone: string;
    whatsapp: string;
  };
  dietaryPreferences?: string[];
  mobilityNotes?: string;
}

export interface Reservation {
  id: string;
  bookingReference: string;
  packageSlug: string;
  packageTitle: string;
  tier: string;
  image: string;
  city: string;
  startDate: string;
  endDate: string;
  partySize: number;
  totalPricePkr: number;
  currency: 'USD' | 'GBP';
  status: 'CONFIRMED' | 'PENDING' | 'COMPLETED' | 'CANCELLED';
  guide: {
    name: string;
    avatarUrl: string;
    phone: string;
    languages: string[];
    rating: number;
  };
  meetingPoint: string;
  safetyTrackingToken?: string;
  hasReviewed?: boolean;
}

const DEFAULT_SAMPLE_RESERVATIONS: Reservation[] = [
  {
    id: 'res-upcoming-01',
    bookingReference: 'DEP-LHR-98421',
    packageSlug: 'lahore-shaam-e-mughal-royal-experience',
    packageTitle: 'Shaam-e-Mughal – The Royal Lahore Experience',
    tier: 'SIGNATURE',
    image: '/images/packages/lahore/shaam-e-mughal.jpg',
    city: 'Lahore',
    startDate: '2026-11-20',
    endDate: '2026-11-22',
    partySize: 2,
    totalPricePkr: 2200000,
    currency: 'USD',
    status: 'CONFIRMED',
    guide: {
      name: 'Tariq Mehmood',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=300&auto=format&fit=crop',
      phone: '+92 300 8492551',
      languages: ['English', 'Urdu', 'Punjabi'],
      rating: 4.9,
    },
    meetingPoint: 'Alamgiri Gate, Shahi Qila (Lahore Fort), Walled City, Lahore',
    safetyTrackingToken: 'token_lahore_royal_98421',
    hasReviewed: false,
  },
  {
    id: 'res-past-01',
    bookingReference: 'DEP-LHR-71049',
    packageSlug: 'lahore-zaiqa-e-lahore-food-trail',
    packageTitle: 'Zaiqa-e-Lahore – Food Trail & Breakfast',
    tier: 'FOOD',
    image: '/images/packages/lahore/zaiqa-e-lahore-food-trail.jpg',
    city: 'Lahore',
    startDate: '2026-10-14',
    endDate: '2026-10-14',
    partySize: 3,
    totalPricePkr: 450000,
    currency: 'USD',
    status: 'COMPLETED',
    guide: {
      name: 'Chef Aslam Butt',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=300&auto=format&fit=crop',
      phone: '+92 332 4541952',
      languages: ['English', 'Urdu'],
      rating: 5.0,
    },
    meetingPoint: 'Delhi Gate Entrance, Circular Road, Lahore',
    safetyTrackingToken: 'token_lahore_food_71049',
    hasReviewed: false,
  },
];

interface AuthContextType {
  user: UserProfile | null;
  apiToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  reservations: Reservation[];
  login: (email: string, pass: string, rememberMe?: boolean) => Promise<boolean>;
  loginWithGoogle: (callbackUrl?: string) => Promise<boolean>;
  signup: (name: string, email: string, pass: string, referralCode?: string) => Promise<boolean>;
  logout: () => void;
  updateProfile: (updated: Partial<UserProfile>) => Promise<void>;
  updateEmergencyContact: (contact: NonNullable<UserProfile['emergencyContact']>) => Promise<void>;
  addReservation: (res: Reservation) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY_USER = 'dep_traveller_user';
const STORAGE_KEY_TOKEN = 'dep_api_token';
const STORAGE_KEY_RESERVATIONS = 'dep_traveller_reservations';

const ALLOW_OFFLINE_DEMO =
  process.env.NODE_ENV !== 'production' &&
  process.env.NEXT_PUBLIC_ALLOW_OFFLINE_DEMO === 'true';

function mapApiUser(apiUser: any): UserProfile {
  return {
    id: apiUser.id,
    name: apiUser.name,
    email: apiUser.email,
    avatarUrl: apiUser.avatarUrl || undefined,
    phone: apiUser.phone || '',
    country: apiUser.country || 'Pakistan',
    referralCode: apiUser.referralCode || 'DAASTAAN-MEMBER',
    walletCreditPkr: apiUser.walletCreditPkr ?? 0,
    emailVerified: Boolean(apiUser.emailVerified),
    emergencyContact: apiUser.emergencyContact || {
      name: '',
      relationship: '',
      phone: '',
      whatsapp: '',
    },
    dietaryPreferences: Array.isArray(apiUser.dietaryPreferences)
      ? apiUser.dietaryPreferences
      : ['Halal Only'],
    mobilityNotes: apiUser.mobilityNotes || '',
  };
}

function mapApiBooking(b: any): Reservation {
  return {
    id: b.id,
    bookingReference: b.id.slice(0, 12).toUpperCase(),
    packageSlug: b.package?.slug || 'lahore-walled-city-heritage-walk',
    packageTitle: b.package?.title || 'Curated Experience',
    tier: b.package?.tier || 'CULTURAL',
    image: b.package?.images?.[0] || '/images/packages/lahore/shaam-e-mughal.jpg',
    city: b.package?.city?.name || 'Lahore',
    startDate: b.startDate ? String(b.startDate).split('T')[0] : '',
    endDate: b.endDate ? String(b.endDate).split('T')[0] : '',
    partySize: b.partySize || 1,
    totalPricePkr: b.totalPkr || 0,
    currency: b.currency === 'GBP' ? 'GBP' : 'USD',
    status:
      b.status === 'COMPLETED'
        ? 'COMPLETED'
        : b.status === 'CANCELLED'
        ? 'CANCELLED'
        : b.status === 'PENDING_PAYMENT'
        ? 'PENDING'
        : 'CONFIRMED',
    guide: {
      name: b.guide?.name || 'Verified Daastaan Guide',
      avatarUrl:
        b.guide?.avatarUrl ||
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?q=80&w=300&auto=format&fit=crop',
      phone: b.guide?.whatsappNumber || '+92 332 4541952',
      languages: b.guide?.languages || ['English', 'Urdu'],
      rating: b.guide?.rating || 4.9,
    },
    meetingPoint: b.pickupLocation || 'Designated Assembly Point',
    safetyTrackingToken: b.safetyToken || undefined,
    hasReviewed: Boolean(b.review),
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [apiToken, setApiToken] = useState<string | null>(null);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { data: session } = useSession();

  const persistToken = useCallback((token: string | null) => {
    setApiToken(token);
    try {
      if (token) {
        localStorage.setItem(STORAGE_KEY_TOKEN, token);
      } else {
        localStorage.removeItem(STORAGE_KEY_TOKEN);
      }
    } catch {
      // ignore
    }
  }, []);

  const persistUser = useCallback((newUser: UserProfile | null) => {
    setUser(newUser);
    try {
      if (newUser) {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(newUser));
      } else {
        localStorage.removeItem(STORAGE_KEY_USER);
      }
    } catch {
      // ignore
    }
  }, []);

  const persistReservations = useCallback((newRes: Reservation[]) => {
    setReservations(newRes);
    try {
      localStorage.setItem(STORAGE_KEY_RESERVATIONS, JSON.stringify(newRes));
    } catch {
      // ignore
    }
  }, []);

  const hydrateFromBackend = useCallback(
    async (token: string | null) => {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL;
      if (!apiUrl || !token) return false;

      try {
        const headers: Record<string, string> = {
          Authorization: `Bearer ${token}`,
        };

        const [meRes, bookingsRes] = await Promise.all([
          fetch(`${apiUrl}/users/me`, { headers, credentials: 'include' }),
          fetch(`${apiUrl}/bookings/my`, { headers, credentials: 'include' }),
        ]);

        if (meRes.ok) {
          const meJson = await meRes.json();
          const apiUser = meJson?.data || meJson;
          if (apiUser?.id) {
            persistUser(mapApiUser(apiUser));
          }
        } else if (meRes.status === 401) {
          persistToken(null);
          persistUser(null);
          return false;
        }

        if (bookingsRes.ok) {
          const bJson = await bookingsRes.json();
          const list = Array.isArray(bJson?.data)
            ? bJson.data
            : Array.isArray(bJson)
            ? bJson
            : [];
          persistReservations(list.map(mapApiBooking));
        }

        return true;
      } catch {
        return false;
      }
    },
    [persistUser, persistToken, persistReservations],
  );

  // Initial hydration
  useEffect(() => {
    const init = async () => {
      try {
        const storedToken = localStorage.getItem(STORAGE_KEY_TOKEN);
        if (storedToken) {
          setApiToken(storedToken);
          await hydrateFromBackend(storedToken);
        }

        const storedUser = localStorage.getItem(STORAGE_KEY_USER);
        if (storedUser) {
          setUser((prev) => prev || JSON.parse(storedUser));
        }

        const storedRes = localStorage.getItem(STORAGE_KEY_RESERVATIONS);
        if (storedRes) {
          setReservations((prev) => (prev.length > 0 ? prev : JSON.parse(storedRes)));
        } else if (!process.env.NEXT_PUBLIC_API_URL) {
          setReservations(DEFAULT_SAMPLE_RESERVATIONS);
        }
      } catch {
        // ignore storage errors
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [hydrateFromBackend]);

  // Sync NextAuth Google session & backend token
  useEffect(() => {
    if (!session?.user) return;

    const syncedToken = (session as any).apiAccessToken as string | undefined;
    if (syncedToken) {
      persistToken(syncedToken);
      hydrateFromBackend(syncedToken);
      return;
    }

    setUser((prevUser) => {
      const googleUser: UserProfile = {
        id: (session.user as any).id || session.user.email || 'usr_google_user',
        name: session.user.name || prevUser?.name || 'Valued Traveller',
        email: session.user.email || prevUser?.email || '',
        avatarUrl: session.user.image || prevUser?.avatarUrl || undefined,
        phone: prevUser?.phone || '',
        country: prevUser?.country || 'International Guest',
        referralCode:
          (session.user as any).referralCode ||
          prevUser?.referralCode ||
          'DAASTAAN-GOOGLE',
        walletCreditPkr: prevUser?.walletCreditPkr ?? 0,
        emailVerified: true,
        emergencyContact: prevUser?.emergencyContact || {
          name: '',
          relationship: '',
          phone: '',
          whatsapp: '',
        },
        dietaryPreferences: prevUser?.dietaryPreferences || ['Halal Only'],
        mobilityNotes: prevUser?.mobilityNotes || '',
      };
      persistUser(googleUser);
      return googleUser;
    });
  }, [session, persistToken, persistUser, hydrateFromBackend]);

  const loginWithGoogle = async (callbackUrl = '/dashboard'): Promise<boolean> => {
    setIsLoading(true);
    try {
      await nextAuthSignIn('google', { callbackUrl: callbackUrl || '/dashboard' });
      return true;
    } catch {
      setIsLoading(false);
      throw new Error('Unable to initiate Google sign-in. Please verify OAuth configuration.');
    }
  };

  const login = async (email: string, password: string, rememberMe = false): Promise<boolean> => {
    setIsLoading(true);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;

    if (apiUrl) {
      let res: Response | null = null;
      try {
        res = await fetch(`${apiUrl}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password, rememberMe }),
        });
      } catch {
        res = null;
      }

      if (res) {
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          setIsLoading(false);
          throw new Error(
            errBody?.error?.message || errBody?.message || 'Invalid email or password.',
          );
        }

        const json = await res.json();
        const payload = json?.data || json;
        if (payload?.accessToken) {
          persistToken(payload.accessToken);
        }
        if (payload?.user) {
          persistUser(mapApiUser(payload.user));
          await hydrateFromBackend(payload.accessToken || apiToken);
          setIsLoading(false);
          return true;
        }
      }
    }

    if (!ALLOW_OFFLINE_DEMO) {
      setIsLoading(false);
      throw new Error(
        'Authentication server is unreachable. Please try again later or sign in with Google.',
      );
    }

    await new Promise((r) => setTimeout(r, 300));
    const demoUser: UserProfile = {
      id: 'usr_dev_demo',
      name: email.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      email: email.toLowerCase().trim(),
      phone: '+92 300 1234567',
      country: 'Pakistan',
      referralCode: 'DEV-PREVIEW',
      walletCreditPkr: 0,
      emailVerified: true,
      emergencyContact: { name: '', relationship: '', phone: '', whatsapp: '' },
      dietaryPreferences: ['Halal Only'],
      mobilityNotes: '',
    };
    persistUser(demoUser);
    setIsLoading(false);
    return true;
  };

  const signup = async (
    name: string,
    email: string,
    password: string,
    referralCode?: string,
  ): Promise<boolean> => {
    setIsLoading(true);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;

    if (apiUrl) {
      let res: Response | null = null;
      try {
        const cleanedRef = referralCode?.trim();
        res = await fetch(`${apiUrl}/auth/signup`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            name,
            email,
            password,
            ...(cleanedRef ? { referralCode: cleanedRef } : {}),
          }),
        });
      } catch {
        res = null;
      }

      if (res) {
        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          setIsLoading(false);
          throw new Error(
            errBody?.error?.message || errBody?.message || 'Unable to register account.',
          );
        }

        const json = await res.json();
        const payload = json?.data || json;
        if (payload?.accessToken) {
          persistToken(payload.accessToken);
        }
        if (payload?.user) {
          persistUser(mapApiUser(payload.user));
          setReservations([]);
          setIsLoading(false);
          return true;
        }
      }
    }

    if (!ALLOW_OFFLINE_DEMO) {
      setIsLoading(false);
      throw new Error(
        'Registration service is currently unavailable. Please try again or continue with Google.',
      );
    }

    await new Promise((r) => setTimeout(r, 300));
    const demoUser: UserProfile = {
      id: `usr_dev_${Date.now()}`,
      name: name.trim(),
      email: email.toLowerCase().trim(),
      phone: '',
      country: 'Pakistan',
      referralCode: `${name.slice(0, 4).toUpperCase()}-DEV`,
      walletCreditPkr: 0,
      emailVerified: false,
      emergencyContact: { name: '', relationship: '', phone: '', whatsapp: '' },
      dietaryPreferences: ['Halal Only'],
      mobilityNotes: '',
    };
    persistUser(demoUser);
    setReservations([]);
    setIsLoading(false);
    return true;
  };

  const logout = () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (apiUrl) {
      fetch(`${apiUrl}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: apiToken ? { Authorization: `Bearer ${apiToken}` } : undefined,
      }).catch(() => {});
    }
    persistToken(null);
    persistUser(null);
    persistReservations([]);
    try {
      nextAuthSignOut({ redirect: false });
    } catch {
      // ignore
    }
  };

  const updateProfile = async (updated: Partial<UserProfile>) => {
    if (!user) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (apiUrl && apiToken) {
      const res = await fetch(`${apiUrl}/users/me`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        credentials: 'include',
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error?.message || err?.message || 'Failed to save profile');
      }
      const json = await res.json();
      const apiUser = json?.data || json;
      if (apiUser?.id) {
        persistUser(mapApiUser(apiUser));
        return;
      }
    }
    persistUser({ ...user, ...updated });
  };

  const updateEmergencyContact = async (
    contact: NonNullable<UserProfile['emergencyContact']>,
  ) => {
    if (!user) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;
    if (apiUrl && apiToken) {
      const res = await fetch(`${apiUrl}/users/me/emergency-contact`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiToken}`,
        },
        credentials: 'include',
        body: JSON.stringify(contact),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(
          err?.error?.message || err?.message || 'Failed to encrypt & save emergency contact',
        );
      }
    }
    persistUser({ ...user, emergencyContact: contact });
  };

  const addReservation = (res: Reservation) => {
    const updated = [res, ...reservations];
    persistReservations(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        apiToken,
        isAuthenticated: !!user,
        isLoading,
        reservations,
        login,
        loginWithGoogle,
        signup,
        logout,
        updateProfile,
        updateEmergencyContact,
        addReservation,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
