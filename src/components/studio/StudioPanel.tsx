"use client";
import {
  Stack,
  Title,
  Card,
  Text,
  Group,
  ActionIcon,
  Badge,
  Button,
  SimpleGrid,
  Box,
} from "@mantine/core";
import {
  IconWaveSquare,
  IconVideo,
  IconSitemap,
  IconFileText,
  IconChevronDown,
  IconEdit,
  IconSettings,
} from "@tabler/icons-react";
import { useSources } from "@/hooks/useSources";

const SUPPORTED_LANGUAGES = [
  "हिन्दी",
  "বাংলা",
  "বাংলা",
  "ಕನ್ನಡ",
  "മലയാളം",
  "मराठी",
  "ਪੰਜਾਬੀ",
  "தமிழ்",
  "తెలుగు",
];

export function StudioPanel() {
  const { data: sources = [] } = useSources();

  const studioOptions = [
    {
      icon: IconWaveSquare,
      title: "Audio Overview",
      description: "Generate an audio overview of your sources",
      available: sources.length > 0,
    },
    {
      icon: IconVideo,
      title: "Video Overview",
      description: "Create a video presentation",
      available: false,
    },
    {
      icon: IconSitemap,
      title: "Mind Map",
      description: "Visualize connections in your content",
      available: sources.length > 0,
    },
    {
      icon: IconFileText,
      title: "Reports",
      description: "Generate detailed reports",
      available: sources.length > 0,
      hasDropdown: true,
    },
  ];

  return (
    <Stack p="md" style={{ height: "100%" }}>
      <Group justify="space-between" mb="sm">
        <Title order={4}>Studio</Title>
        <ActionIcon variant="subtle" size="sm">
          <IconSettings size={16} />
        </ActionIcon>
      </Group>

      <Card p="sm" withBorder mb="md">
        <Text size="sm" mb="xs">
          Create an Audio Overview in:
        </Text>
        <Group gap={4}>
          {SUPPORTED_LANGUAGES.slice(0, 4).map((lang) => (
            <Badge key={lang} variant="outline" size="xs">
              {lang}
            </Badge>
          ))}
          <Badge variant="outline" size="xs">
            +5 more
          </Badge>
        </Group>
      </Card>

      <SimpleGrid cols={2} spacing="sm" mb="md">
        {studioOptions.map((option) => {
          const IconComponent = option.icon;
          return (
            <Card
              key={option.title}
              p="md"
              withBorder
              style={{
                cursor: option.available ? "pointer" : "default",
                opacity: option.available ? 1 : 0.6,
              }}
            >
              <Stack gap="xs" align="center">
                <IconComponent size={24} />
                <Text size="sm" fw={500} ta="center">
                  {option.title}
                </Text>
                {option.hasDropdown && (
                  <ActionIcon size="xs" variant="subtle">
                    <IconChevronDown size={12} />
                  </ActionIcon>
                )}
              </Stack>
            </Card>
          );
        })}
      </SimpleGrid>

      <Box
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <Stack align="center" gap="sm">
          <IconEdit size={32} color="gray" />
          <Text size="sm" c="dimmed" ta="center">
            Studio output will be saved here.
          </Text>
          <Text size="xs" c="dimmed" ta="center">
            After adding sources, click to add Audio Overview, study guide, mind
            map and more!
          </Text>
        </Stack>
      </Box>
    </Stack>
  );
}
