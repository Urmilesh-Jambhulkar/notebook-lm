import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Source } from "@/types";

const api = {
  getSources: async (): Promise<Source[]> => {
    const response = await fetch("/api/sources");
    return response.json();
  },

  uploadSource: async (file: File): Promise<Source> => {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch("/api/sources", {
      method: "POST",
      body: formData,
    });
    return response.json();
  },
};

export function useSources() {
  return useQuery({
    queryKey: ["sources"],
    queryFn: api.getSources,
  });
}

export function useUploadSource() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: api.uploadSource,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["sources"] });
    },
  });
}
