import { useState, useEffect, KeyboardEvent } from "react";
import { Send } from "lucide-react";
import { User as IUser, Chat as IChat, Message as IMessage } from "./types";

const API_BASE_URL = "http://localhost:3000";

export default function ChatApp() {
  const [currentUser, setCurrentUser] = useState<IUser | null>(null);
  const [username, setUsername] = useState("");
  const [users, setUsers] = useState<IUser[]>([]);
  const [chats, setChats] = useState<IChat[]>([]);
  const [selectedChat, setSelectedChat] = useState<IChat | null>(null);
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");

  useEffect(() => {
    if (currentUser) {
      fetchUsers();
      fetchChats();
    }
  }, [currentUser]);

  const fetchUsers = async () => {
    const res = await fetch(`${API_BASE_URL}/users`);
    const data = await res.json();
    setUsers(data.filter((u: IUser) => u.id !== currentUser?.id));
  };

  const fetchChats = async () => {
    const res = await fetch(`${API_BASE_URL}/chats`);
    const data = await res.json();
    setChats(data);
  };

  const fetchMessages = async (chatId: number) => {
    const res = await fetch(`${API_BASE_URL}/messages/chat/${chatId}`);
    const data = await res.json();
    setMessages(data);
  };

  const handleLogin = async () => {
    const res = await fetch(`${API_BASE_URL}/users`);
    const data = await res.json();
    const user = data.find((u: IUser) => u.username === username);
    if (user) {
      setCurrentUser(user);
    } else {
      alert("User not found");
    }
  };

  const handleUserClick = async (clickedUser: IUser) => {
    let existingChat = chats.find(
      (chat) =>
        (chat.user1Id === currentUser?.id && chat.user2Id === clickedUser.id) ||
        (chat.user2Id === currentUser?.id && chat.user1Id === clickedUser.id)
    );

    if (!existingChat) {
      const res = await fetch(`${API_BASE_URL}/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user1Id: currentUser!.id,
          user2Id: clickedUser.id,
        }),
      });

      if (!res.ok) {
        alert("Failed to create chat");
        return;
      }

      const newChat = await res.json();
      setChats((prev) => [...prev, newChat]);
      existingChat = newChat;
    }

    if (existingChat) {
      setSelectedChat(existingChat);
      fetchMessages(existingChat.id);
    }
  };

  const handleSendMessage = async () => {
    if (!selectedChat || !currentUser || newMessage.trim() === "") return;

    const receiverId =
      selectedChat.user1Id === currentUser.id
        ? selectedChat.user2Id
        : selectedChat.user1Id;

    const res = await fetch(`${API_BASE_URL}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        senderId: currentUser.id,
        receiverId,
        chatId: selectedChat.id,
        content: newMessage,
      }),
    });

    if (!res.ok) {
      alert("Failed to send message");
      return;
    }

    const message = await res.json();

    // Optional: update chat last message
    await fetch(`${API_BASE_URL}/chats/${selectedChat.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lastMsg: newMessage }),
    });

    setMessages((prev) => [...prev, message]);
    setNewMessage("");
  };

  if (!currentUser) {
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <h1 className="text-2xl mb-4">Login</h1>
        <input
          type="text"
          placeholder="Enter username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="p-2 border rounded mb-2"
        />
        <button
          onClick={handleLogin}
          className="px-4 py-2 bg-blue-500 text-white rounded"
        >
          Login
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="w-1/4 border-r p-4 overflow-y-auto">
        <h2 className="text-lg font-bold mb-2">Users</h2>
        {users.map((user) => (
          <div
            key={user.id}
            className="p-2 hover:bg-gray-100 cursor-pointer"
            onClick={() => handleUserClick(user)}
          >
            {user.username}
          </div>
        ))}
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col">
        {selectedChat ? (
          <>
            {/* <div className="p-4 border-b font-bold">
              Chat with{" "}
              {selectedChat.user1Id === currentUser.id
                ? selectedChat.user1Id
                : selectedChat.user1Id}
            </div> */}
            <div className="flex-1 p-4 overflow-y-auto space-y-2">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2 rounded w-fit ${
                    msg.senderId === currentUser.id
                      ? "bg-blue-200 ml-auto"
                      : "bg-gray-200"
                  }`}
                >
                  {msg.content}
                </div>
              ))}
            </div>
            <div className="p-4 border-t flex gap-2">
              <input
                type="text"
                className="flex-1 border rounded p-2"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e: KeyboardEvent<HTMLInputElement>) =>
                  e.key === "Enter" && handleSendMessage()
                }
                placeholder="Type a message..."
              />
              <button
                className="bg-blue-500 text-white px-4 py-2 rounded"
                onClick={handleSendMessage}
              >
                <Send size={16} />
              </button>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            Select a user to start chatting
          </div>
        )}
      </div>
    </div>
  );
}


