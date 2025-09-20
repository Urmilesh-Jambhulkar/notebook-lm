"use client";
import {
  Stack,
  Title,
  Button,
  Text,
  Group,
  ActionIcon,
  Paper,
  Badge,
  Center,
  Box,
} from "@mantine/core";
import { Dropzone } from "@mantine/dropzone";
import {
  IconPlus,
  IconSearch,
  IconFile,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import { useSources, useUploadSource } from "@/hooks/useSources";
import { notifications } from "@mantine/notifications";

export function SourcesPanel() {
  const { data: sources = [], isLoading } = useSources();
  const uploadMutation = useUploadSource();

  const handleFileUpload = async (files: File[]) => {
    for (const file of files) {
      try {
        await uploadMutation.mutateAsync(file);
        notifications.show({
          title: "Success",
          message: `${file.name} uploaded successfully`,
          color: "green",
        });
      } catch (error) {
        notifications.show({
          title: "Error",
          message: `Failed to upload ${file.name}`,
          color: "red",
        });
      }
    }
  };

  return (
    <Stack p="md" style={{ height: "100%" }}>
      <Group justify="space-between">
        <Title order={4}>Sources</Title>
        <Group gap="xs">
          <ActionIcon variant="subtle" size="sm">
            <IconPlus size={16} />
          </ActionIcon>
          <ActionIcon variant="subtle" size="sm">
            <IconSearch size={16} />
          </ActionIcon>
        </Group>
      </Group>

      {sources.length === 0 ? (
        <Box style={{ flex: 1 }}>
          <Center style={{ height: "200px" }}>
            <Stack align="center" gap="sm">
              <IconFile size={32} color="gray" />
              <Text size="sm" c="dimmed" ta="center">
                Saved sources will appear here
              </Text>
              <Text size="xs" c="dimmed" ta="center">
                Click Add source above to add PDFs, websites, text, videos or
                audio files. Or import a file directly from Google Drive.
              </Text>
            </Stack>
          </Center>

          <Dropzone
            onDrop={handleFileUpload}
            loading={uploadMutation.isPending}
            accept={["application/pdf", "text/plain", "text/markdown"]}
          >
            <Group
              justify="center"
              gap="xl"
              style={{ minHeight: 120, pointerEvents: "none" }}
            >
              <Dropzone.Accept>
                <IconUpload size={32} />
              </Dropzone.Accept>
              <Dropzone.Reject>
                <IconX size={32} />
              </Dropzone.Reject>
              <Dropzone.Idle>
                <IconUpload size={32} color="gray" />
              </Dropzone.Idle>

              <div>
                <Text size="lg" inline>
                  Drag files here or click to select
                </Text>
                <Text size="sm" c="dimmed" inline mt={7}>
                  PDF, text files, or markdown supported
                </Text>
              </div>
            </Group>
          </Dropzone>
        </Box>
      ) : (
        <Stack gap="xs" style={{ flex: 1, overflow: "auto" }}>
          {sources.map((source) => (
            <Paper key={source.id} p="sm" withBorder>
              <Group justify="space-between">
                <Stack gap={4} style={{ flex: 1 }}>
                  <Text size="sm" fw={500} truncate>
                    {source.name}
                  </Text>
                  <Group gap="xs">
                    <Badge size="xs" variant="outline">
                      {source.type.toUpperCase()}
                    </Badge>
                    <Text size="xs" c="dimmed">
                      {new Date(source.uploadedAt).toLocaleDateString()}
                    </Text>
                  </Group>
                </Stack>
              </Group>
            </Paper>
          ))}

          <Button
            variant="light"
            leftSection={<IconPlus size={16} />}
            onClick={() =>
              (document.querySelector('input[type="file"]') as HTMLInputElement)?.click()
            }
          >
            Add source
          </Button>
        </Stack>
      )}
    </Stack>
  );
}