"use client";
import { useChat } from "@ai-sdk/react";
import {
  Stack,
  Paper,
  Text,
  TextInput,
  ActionIcon,
  Group,
  Avatar,
  Box,
  Center,
  Button,
} from "@mantine/core";
import { IconSend, IconUpload } from "@tabler/icons-react";
import { useSources } from "@/hooks/useSources";

export function ChatPanel() {
  const { data: sources = [] } = useSources();
  const { messages, input, setInput, handleSubmit, isLoading } = useChat({
    endpoint: "/api/chat",
    body: { sources },
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
  };

  const hasMessages = messages.length > 0;

  // if (!hasMessages) {
  //   return (
  //     <Center style={{ height: "100%", minHeight: 400 }}>
  //       <Stack align="center" gap="lg">
  //         <IconUpload size={48} color="gray" />
  //         <Text size="xl" fw={500}>
  //           Add a source to get started
  //         </Text>
  //         <Button variant="filled" size="md">
  //           Upload a source
  //         </Button>
  //       </Stack>
  //     </Center>
  //   );
  // }

  return (
    <Stack style={{ height: "100%" }} gap={0}>
      {/* Messages Area */}
      <Box style={{ flex: 1, overflow: "auto", padding: "1rem" }}>
        <Stack gap="md">
          {messages.map((message) => (
            <Group key={message.id} align="flex-start" gap="sm">
              <Avatar
                size="sm"
                radius="xl"
                color={message.role === "user" ? "blue" : "gray"}
              >
                {message.role === "user" ? "U" : "AI"}
              </Avatar>
              <Paper
                p="sm"
                style={{
                  flex: 1,
                  backgroundColor:
                    message.role === "user" ? "#f8f9fa" : "white",
                  border:
                    message.role === "assistant" ? "1px solid #e9ecef" : "none",
                }}
              >
                <Text size="sm">{message.text}</Text>
              </Paper>
            </Group>
          ))}
          {isLoading && (
            <Group align="flex-start" gap="sm">
              <Avatar size="sm" radius="xl" color="gray">
                AI
              </Avatar>
              <Paper p="sm" style={{ border: "1px solid #e9ecef" }}>
                <Text size="sm" c="dimmed">
                  Thinking...
                </Text>
              </Paper>
            </Group>
          )}
        </Stack>
      </Box>

      {/* Input Area */}
      <Paper p="md" style={{ borderTop: "1px solid #e9ecef" }}>
        <form onSubmit={handleSubmit}>
          <Group gap="xs">
            <TextInput
              style={{ flex: 1 }}
              placeholder="Upload a source to get started"
              value={input}
              onChange={handleInputChange}
              disabled={sources.length === 0}
            />
            <Text size="xs" c="dimmed">
              {sources.length} sources
            </Text>
            <ActionIcon
              type="submit"
              variant="filled"
              // disabled={!input.trim() || sources.length === 0}
              loading={isLoading}
            >
              <IconSend size={16} />
            </ActionIcon>
          </Group>
        </form>
      </Paper>
    </Stack>
  );
}
