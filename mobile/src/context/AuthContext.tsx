import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";

import {
  clearAuth,
  getUser,
  isAuthenticated,
  saveAuth,
} from "../services/auth.storage";

import {
  me,
  type AuthUser,
} from "../services/auth.service";

type User = AuthUser;

type AuthContextType = {
  user: User | null;
  isLoggedIn: boolean;
  loading: boolean;
  refreshUser: () => Promise<void>;
  loginUser: (token: string, user: User) => Promise<void>;
  logoutUser: () => Promise<void>;
};

const AuthContext =
  createContext<AuthContextType | null>(null);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] =
    useState<User | null>(null);

  const [loading, setLoading] =
    useState(true);

  // Actualisation de l'utilisateur

  const refreshUser = useCallback(async () => {
    try {
      const auth = await isAuthenticated();

      if (!auth) {
        setUser(null);
        return;
      }

      const currentUser = await me();

      setUser(currentUser);
    } catch {
      try {
        await clearAuth();
      } finally {
        setUser(null);
      }
    }
  }, []);

  // Connexion

  const loginUser = async (
    token: string,
    userData: User,
  ) => {
    await saveAuth(token, userData);

    setUser(userData);
  };

  // Déconnexion

  const logoutUser = async () => {
    await clearAuth();

    setUser(null);
  };

  // Initialisation de la session

  useEffect(() => {
    const init = async () => {
      try {
        const localUser = await getUser();

        if (localUser) {
          setUser(localUser);
        }

        await refreshUser();
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    void init();
  }, [refreshUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoggedIn: !!user,
        loading,
        refreshUser,
        loginUser,
        logoutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth doit être utilisé dans AuthProvider",
    );
  }

  return context;
}