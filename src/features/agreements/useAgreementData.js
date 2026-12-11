import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { agreementRequest, agreementsEnabled } from "./agreementApi";
export default function useAgreementData(operation, variables) {
  const { i18n } = useTranslation();
  const language = (i18n.resolvedLanguage || i18n.language || "").startsWith("en") ? "en" : "nb";
  const key = JSON.stringify(variables);
  const [state, setState] = useState({
    data: null,
    loading: agreementsEnabled,
    error: "",
  });
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!agreementsEnabled) return;
    const n = ++generation.current;
    setState({ data: null, loading: true, error: "" });
    try {
      const data = await agreementRequest(operation, JSON.parse(key));
      if (n === generation.current)
        setState({ data, loading: false, error: "" });
    } catch (e) {
      if (n === generation.current)
        setState({ data: null, loading: false, error: e.message });
    }
  }, [operation, key]);
  const cancel = useCallback(() => {
    generation.current += 1;
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => {
      window.clearTimeout(timer);
      cancel();
    };
  }, [refresh, cancel, language]);
  return { ...state, refresh, enabled: agreementsEnabled };
}
