import { useState, useEffect, useRef } from "react";
import { Send, ImageIcon } from "lucide-react";
import { io, Socket } from "socket.io-client";

interface IUser {
  id: number;
  username: string;
  email: string;
}

interface IChat {
  id: number;
  user1Id: number;
  user2Id: number;
  lastMsg?: string;
}

interface IMessage {
  id: number;
  senderId: number;
  receiverId: number;
  chatId: number;
  content?: string;
  image?: string;
  createdAt: string;
  sender: IUser;
  receiver: IUser;
}

const API_BASE_URL = "http://localhost:3000";

export default function ChatApp() {
  const [currentUser, setCurrentUser] = useState<IUser | null>(null);
  const [username, setUsername] = useState("");
  const [users, setUsers] = useState<IUser[]>([]);
  const [chats, setChats] = useState<IChat[]>([]);
  const [selectedChat, setSelectedChat] = useState<IChat | null>(null);
  const [messages, setMessages] = useState<IMessage[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  console.log(messages);

  // Socket.IO client instance state
  const [socket, setSocket] = useState<Socket | null>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Initialize socket connection once on component mount
  useEffect(() => {
    const newSocket = io(API_BASE_URL, { transports: ["websocket"] });
    setSocket(newSocket);

    newSocket.on("connect", () => {
      console.log("Socket connected:", newSocket.id);
    });

    return () => {
      newSocket.disconnect();
      console.log("Socket disconnected");
    };
  }, []);

  // Join chat room and listen for real-time messages on selectedChat change
  // Replace the existing socket listener useEffect with this improved version
  useEffect(() => {
    if (socket && selectedChat) {
      console.log(`Joining chat room chat_${selectedChat.id}`);
      socket.emit("joinChat", { chatId: selectedChat.id });

      const handleNewMessage = (message: IMessage) => {
        console.log("Received newMessage via socket:", message);
        setMessages((prev) => {
          // More robust duplicate check - check by multiple criteria
          const isDuplicate = prev.some((m) => {
            // Check by ID first (most reliable)
            if (m.id && message.id && m.id === message.id) {
              return true;
            }

            // Fallback: check by content, sender, receiver, and timestamp
            // This helps when IDs might not match exactly
            return (
              m.senderId === message.senderId &&
              m.receiverId === message.receiverId &&
              m.chatId === message.chatId &&
              m.content === message.content &&
              m.image === message.image &&
              // Compare timestamps within a small window (1 second)
              Math.abs(
                new Date(m.createdAt).getTime() -
                  new Date(message.createdAt).getTime()
              ) < 1000
            );
          });

          if (isDuplicate) {
            console.log("Duplicate message detected, ignoring");
            return prev;
          }

          return [...prev, message];
        });
      };

      socket.on("newMessage", handleNewMessage);

      return () => {
        socket.off("newMessage", handleNewMessage);
      };
    }
  }, [socket, selectedChat]);

  useEffect(() => {
    if (currentUser) {
      fetchUsers();
      fetchChats();
    }
  }, [currentUser]);

  const fetchUsers = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users`);
      const data = await res.json();
      setUsers(data.filter((u: IUser) => u.id !== currentUser?.id));
    } catch (error) {
      console.error("Error fetching users:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchChats = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/chats`);
      const data = await res.json();
      setChats(data);
    } catch (error) {
      console.error("Error fetching chats:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMessages = async (chatId: number) => {
    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/messages/chat/${chatId}`);
      const data = await res.json();
      setMessages(data);
    } catch (error) {
      console.error("Error fetching messages:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!username.trim()) return;

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/users`);
      const data = await res.json();
      const user = data.find((u: IUser) => u.username === username);
      if (user) {
        setCurrentUser(user);
      } else {
        alert("User not found");
      }
    } catch (error) {
      console.error("Login error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUserClick = async (clickedUser: IUser) => {
    if (!currentUser) return;

    setIsLoading(true);
    try {
      // Check for existing chat
      let existingChat = chats.find(
        (chat) =>
          (chat.user1Id === currentUser.id &&
            chat.user2Id === clickedUser.id) ||
          (chat.user2Id === currentUser.id && chat.user1Id === clickedUser.id)
      );

      // Create new chat if doesn't exist
      if (!existingChat) {
        const res = await fetch(`${API_BASE_URL}/chats`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user1Id: currentUser.id,
            user2Id: clickedUser.id,
          }),
        });

        if (!res.ok) throw new Error("Failed to create chat");

        const newChat = await res.json();
        setChats((prev) => [...prev, newChat]);
        existingChat = newChat;
      }

      // Set the selected chat and fetch messages
      setSelectedChat(existingChat);
      await fetchMessages(existingChat.id);
      resetMessageInput();
    } catch (error) {
      console.error("Error handling user click:", error);
      alert("Failed to start chat");
    } finally {
      setIsLoading(false);
    }
  };

  const handleChatClick = async (chat: IChat) => {
    setIsLoading(true);
    try {
      setSelectedChat(chat);
      await fetchMessages(chat.id);
      resetMessageInput();
    } catch (error) {
      console.error("Error handling chat click:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // Validate file type
      if (!file.type.startsWith("image/")) {
        alert("Please select a valid image file");
        return;
      }

      // Validate file size (optional - e.g., 5MB limit)
      if (file.size > 5 * 1024 * 1024) {
        alert("Image size should be less than 5MB");
        return;
      }

      setImageFile(file);

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const resetMessageInput = () => {
    setNewMessage("");
    setImageFile(null);
    setImagePreview(null);
  };

  const handleSendMessage = async () => {
    if (
      !selectedChat ||
      !currentUser ||
      (newMessage.trim() === "" && !imageFile)
    ) {
      return;
    }

    setIsLoading(true);

    try {
      const receiverId =
        selectedChat.user1Id === currentUser.id
          ? selectedChat.user2Id
          : selectedChat.user1Id;

      let response;

      if (imageFile) {
        const formData = new FormData();
        formData.append("senderId", currentUser.id.toString());
        formData.append("receiverId", receiverId.toString());
        formData.append("chatId", selectedChat.id.toString());
        if (newMessage.trim()) formData.append("content", newMessage.trim());
        formData.append("image", imageFile);

        response = await fetch(`${API_BASE_URL}/messages`, {
          method: "POST",
          body: formData,
        });
      } else {
        response = await fetch(`${API_BASE_URL}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            senderId: currentUser.id,
            receiverId,
            chatId: selectedChat.id,
            content: newMessage.trim(),
          }),
        });
      }

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to send message");
      }

      const message = await response.json();

      // Emit the message over socket for real-time update
      if (socket) {
        socket.emit("sendMessage", {
          chatId: selectedChat.id,
          senderId: currentUser.id,
          receiverId,
          content: message.content,
          image: message.image,
          createdAt: message.createdAt || new Date().toISOString(), // ✅ ADD THIS LINE
        });
      }

      // REMOVED: Don't update local messages here - let socket handle it
      // setMessages((prev) => [...prev, message]);

      // Update last message in chat list
      const lastMsgContent = newMessage.trim() || "📷 Image";
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === selectedChat.id
            ? { ...chat, lastMsg: lastMsgContent }
            : chat
        )
      );

      resetMessageInput();
    } catch (error) {
      console.error("Message send error:", error);
      alert(error instanceof Error ? error.message : "Failed to send message");
    } finally {
      setIsLoading(false);
    }
  };

  const getOtherUser = (chat: IChat) => {
    if (!currentUser) return null;
    const otherUserId =
      chat.user1Id === currentUser.id ? chat.user2Id : chat.user1Id;
    return users.find((u) => u.id === otherUserId);
  };

  if (!currentUser) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50">
        <div className="w-full max-w-md p-8 bg-white rounded-lg shadow-md">
          <h1 className="text-2xl font-bold mb-6 text-center">
            Chat App Login
          </h1>
          <div className="space-y-4">
            <div>
              <label
                htmlFor="username"
                className="block text-sm font-medium text-gray-700 mb-1"
              >
                Username
              </label>
              <input
                type="text"
                id="username"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full p-3 border rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                onKeyDown={(e) => e.key === "Enter" && handleLogin()}
              />
            </div>
            <button
              onClick={handleLogin}
              disabled={isLoading || !username.trim()}
              className={`w-full py-3 px-4 rounded-md text-white font-medium ${
                isLoading || !username.trim()
                  ? "bg-blue-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
            >
              {isLoading ? "Logging in..." : "Login"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div className="w-80 border-r bg-white flex flex-col">
        <div className="p-4 border-b">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold">
              {currentUser.username.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="font-bold">{currentUser.username}</h2>
              <p className="text-xs text-gray-500">Online</p>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="p-3">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Active Users
            </h3>
            {users.length > 0 ? (
              users.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center p-2 hover:bg-gray-50 rounded-md cursor-pointer"
                  onClick={() => handleUserClick(user)}
                >
                  <div className="w-8 h-8 rounded-full bg-green-500 flex items-center justify-center text-white text-xs mr-3">
                    {user.username.charAt(0).toUpperCase()}
                  </div>
                  <span>{user.username}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-gray-500 p-2">
                No other users available
              </p>
            )}
          </div>

          <div className="p-3 border-t">
            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Your Chats
            </h3>
            {chats
              .filter(
                (chat) =>
                  chat.user1Id === currentUser.id ||
                  chat.user2Id === currentUser.id
              )
              .map((chat) => {
                const otherUser = getOtherUser(chat);
                return (
                  <div
                    key={chat.id}
                    className={`flex items-center p-2 rounded-md cursor-pointer ${
                      selectedChat?.id === chat.id
                        ? "bg-blue-50"
                        : "hover:bg-gray-50"
                    }`}
                    onClick={() => handleChatClick(chat)}
                  >
                    <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center text-white text-xs mr-3">
                      {otherUser?.username.charAt(0).toUpperCase() || "?"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium">
                        {otherUser?.username ||
                          `User ${
                            chat.user1Id === currentUser.id
                              ? chat.user2Id
                              : chat.user1Id
                          }`}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {chat.lastMsg || "No messages yet"}
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      {/* Chat window */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="border-b p-4 bg-white flex items-center">
          {selectedChat ? (
            <>
              <div className="w-10 h-10 rounded-full bg-purple-600 flex items-center justify-center text-white font-bold mr-3">
                {getOtherUser(selectedChat)?.username.charAt(0).toUpperCase() ||
                  "?"}
              </div>
              <h2 className="font-semibold text-lg">
                {getOtherUser(selectedChat)?.username || "Unknown User"}
              </h2>
            </>
          ) : (
            <h2 className="font-semibold text-lg text-gray-500">
              Select a chat
            </h2>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
          {!selectedChat ? (
            <p className="text-center text-gray-400 mt-10">
              Please select a user or chat to start messaging.
            </p>
          ) : isLoading ? (
            <p className="text-center text-gray-400 mt-10">
              Loading messages...
            </p>
          ) : messages.length === 0 ? (
            <p className="text-center text-gray-400 mt-10">No messages yet.</p>
          ) : (
            messages.map((msg) => {
              const isSentByCurrentUser = msg.senderId === currentUser.id;
              return (
                <div
                  key={msg.id}
                  className={`flex ${
                    isSentByCurrentUser ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-xs p-3 rounded-lg break-words ${
                      isSentByCurrentUser
                        ? "bg-blue-600 text-white"
                        : "bg-white border border-gray-300 text-gray-800"
                    }`}
                  >
                    {msg.content && <p>{msg.content}</p>}
                    {msg.image && (
                      <img
                        src={msg.image}
                        alt="sent image"
                        className="mt-2 max-w-full rounded-md"
                      />
                    )}
                    <p className="text-xs text-gray-300 mt-1 text-right">
                      {msg.createdAt &&
                      !isNaN(new Date(msg.createdAt).getTime())
                        ? new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Sending..."}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Message input */}
        {selectedChat && (
          <div className="p-4 bg-white border-t flex items-center space-x-3">
            <input
              type="text"
              placeholder="Type your message..."
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              className="flex-1 p-3 border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <label
              htmlFor="image-upload"
              className="cursor-pointer p-2 rounded-md hover:bg-gray-200"
              title="Attach image"
            >
              <ImageIcon size={24} />
              <input
                type="file"
                id="image-upload"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
            <button
              onClick={handleSendMessage}
              disabled={isLoading || (newMessage.trim() === "" && !imageFile)}
              className={`p-3 rounded-md text-white ${
                isLoading || (newMessage.trim() === "" && !imageFile)
                  ? "bg-blue-400 cursor-not-allowed"
                  : "bg-blue-600 hover:bg-blue-700"
              }`}
              title="Send message"
            >
              <Send size={20} />
            </button>
          </div>
        )}

        {/* Image preview */}
        {imagePreview && (
          <div className="p-4 bg-gray-100 border-t flex items-center space-x-3">
            <img
              src={imagePreview}
              alt="preview"
              className="max-h-32 rounded-md border"
            />
            <button
              onClick={() => {
                setImageFile(null);
                setImagePreview(null);
              }}
              className="text-red-600 font-bold px-3 py-1 rounded hover:bg-red-100"
            >
              Remove
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
