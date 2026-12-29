import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "../context/AuthContext";
import {
  getMyProviderProfileOrNull,
  getProviderApprovalStatus,
  type ProviderApprovalStatus,
} from "../services/provider-profile-completion";

export type ProviderApprovalCheck = ProviderApprovalStatus | "checking" | "error";
type Check = { id: string; status: ProviderApprovalCheck; error?: string; profession?: { category: string; jobTitle: string } };

export function useProviderApproval() {
  const { user, loading, isLoggedIn } = useAuth();
  const id = !loading && isLoggedIn && user?.role === "PROVIDER" ? user.id : null;
  const [check, setCheck] = useState<Check | null>(null);
  const [revision, setRevision] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!id) {
      setCheck(null);
      return;
    }
    let current = true;
    setCheck({ id, status: "checking" });
    void getMyProviderProfileOrNull().then(profile => {
      if (current) setCheck({ id, status: getProviderApprovalStatus(profile), profession: profile ? { category: profile.category, jobTitle: profile.jobTitle } : undefined });
    }).catch(error => {
      if (current) setCheck({
        id,
        status: "error",
        error: error instanceof Error ? error.message : "Vérification du profil impossible.",
      });
    });
    return () => { current = false; };
  }, [id, revision]));

  const reload = useCallback(() => {
    if (!id) return;
    setCheck({ id, status: "checking" });
    setRevision(n => n + 1);
  }, [id]);

  const status: ProviderApprovalCheck = id && check?.id === id ? check?.status ?? "checking" : "checking";
  return { status, profession: check?.id === id ? check?.profession : undefined, error: check?.id === id ? check?.error : undefined, reload };
}
