import { useEffect, useState } from "react";
import { apiClient } from "@/api/client";

// Profile photos live in private storage, so they're shown through a signed URL
// that is refreshed whenever the component mounts.
export default function useAvatarUrl(fileUri) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let active = true;
    if (!fileUri) {
      setUrl(null);
      return;
    }
    apiClient.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri, expires_in: 3600 })
      .then((result) => {
        if (active) setUrl(result?.signed_url || null);
      })
      .catch(() => {
        if (active) setUrl(null);
      });
    return () => {
      active = false;
    };
  }, [fileUri]);

  return url;
}