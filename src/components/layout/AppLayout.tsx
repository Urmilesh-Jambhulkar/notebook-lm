"use client";
import { AppShell, Group, Title, ActionIcon } from "@mantine/core";
import { IconSettings, IconShare } from "@tabler/icons-react";
import { SourcesPanel } from "@/components/sources/SourcesPanel";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { StudioPanel } from "@/components/studio/StudioPanel";

export function AppLayout() {
  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 300, breakpoint: "sm" }}
      aside={{ width: 350, breakpoint: "md" }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Title order={3}>Unified Knowledge Guru</Title>
          <Group>
            <ActionIcon variant="subtle" color="gray">
              <IconShare size={20} />
            </ActionIcon>
            <ActionIcon variant="subtle" color="gray">
              <IconSettings size={20} />
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar>
        <SourcesPanel />
      </AppShell.Navbar>

      <AppShell.Main>
        <ChatPanel />
      </AppShell.Main>

      <AppShell.Aside>
        <StudioPanel />
      </AppShell.Aside>
    </AppShell>
  );
}
