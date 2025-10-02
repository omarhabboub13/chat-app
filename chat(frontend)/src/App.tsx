import { useState, useEffect, useRef } from "react";
import {
  Send,
  X,
  CheckCheck,
  Search,
  MoreVertical,
  Paperclip,
} from "lucide-react";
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
  const [searchQuery, setSearchQuery] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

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

  useEffect(() => {
    if (socket && selectedChat) {
      console.log(`Joining chat room chat_${selectedChat.id}`);
      socket.emit("joinChat", { chatId: selectedChat.id });

      const handleNewMessage = (message: IMessage) => {
        console.log("Received newMessage via socket:", message);
        setMessages((prev) => {
          const isDuplicate = prev.some((m) => {
            if (m.id && message.id && m.id === message.id) {
              return true;
            }
            return (
              m.senderId === message.senderId &&
              m.receiverId === message.receiverId &&
              m.chatId === message.chatId &&
              m.content === message.content &&
              m.image === message.image &&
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
      let existingChat = chats.find(
        (chat) =>
          (chat.user1Id === currentUser.id &&
            chat.user2Id === clickedUser.id) ||
          (chat.user2Id === currentUser.id && chat.user1Id === clickedUser.id)
      );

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

      if (!file.type.startsWith("image/")) {
        alert("Please select a valid image file");
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        alert("Image size should be less than 5MB");
        return;
      }

      setImageFile(file);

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

      if (socket) {
        socket.emit("sendMessage", {
          chatId: selectedChat.id,
          senderId: currentUser.id,
          receiverId,
          content: message.content,
          image: message.image,
          createdAt: message.createdAt || new Date().toISOString(),
        });
      }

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

  const getInitials = (name: string) => {
    return name.charAt(0).toUpperCase();
  };

  const getAvatarColor = (id: number) => {
    const colors = [
      "bg-gradient-to-br from-blue-400 to-blue-600",
      "bg-gradient-to-br from-purple-400 to-purple-600",
      "bg-gradient-to-br from-pink-400 to-pink-600",
      "bg-gradient-to-br from-green-400 to-green-600",
      "bg-gradient-to-br from-yellow-400 to-yellow-600",
      "bg-gradient-to-br from-red-400 to-red-600",
      "bg-gradient-to-br from-indigo-400 to-indigo-600",
      "bg-gradient-to-br from-teal-400 to-teal-600",
    ];
    return colors[id % colors.length];
  };

  const filteredUsers = users.filter((user) =>
    user.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredChats = chats
    .filter(
      (chat) =>
        chat.user1Id === currentUser?.id || chat.user2Id === currentUser?.id
    )
    .filter((chat) => {
      const otherUser = getOtherUser(chat);
      return otherUser?.username
        .toLowerCase()
        .includes(searchQuery.toLowerCase());
    });

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50">
        <div className="w-full max-w-md p-8 m-4">
          <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-600 p-8 text-center">
              <div className="w-20 h-20 mx-auto mb-4 bg-white rounded-full flex items-center justify-center">
                <Send className="text-blue-600" size={36} />
              </div>
              <h1 className="text-3xl font-bold text-white mb-2">
                Welcome Back
              </h1>
              <p className="text-blue-100">Sign in to continue chatting</p>
            </div>
            <div className="p-8">
              <div className="space-y-5">
                <div>
                  <label
                    htmlFor="username"
                    className="block text-sm font-semibold text-gray-700 mb-2"
                  >
                    Username
                  </label>
                  <input
                    type="text"
                    id="username"
                    placeholder="Enter your username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 border-2 border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
                    onKeyDown={(e) => e.key === "Enter" && handleLogin()}
                  />
                </div>
                <button
                  onClick={handleLogin}
                  disabled={isLoading || !username.trim()}
                  className={`w-full py-3 px-4 rounded-xl text-white font-semibold transition-all transform ${
                    isLoading || !username.trim()
                      ? "bg-gray-400 cursor-not-allowed"
                      : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 hover:scale-[1.02] active:scale-[0.98]"
                  }`}
                >
                  {isLoading ? "Signing in..." : "Sign In"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Sidebar */}
      <div className="w-96 bg-white border-r border-gray-200 flex flex-col shadow-xl">
        {/* User Profile Header */}
        <div className="p-5 border-b border-gray-200 bg-gradient-to-r from-blue-600 to-indigo-600">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div
                className={`w-12 h-12 rounded-full ${getAvatarColor(
                  currentUser.id
                )} flex items-center justify-center text-white font-bold text-lg shadow-lg`}
              >
                {getInitials(currentUser.username)}
              </div>
              <div>
                <h2 className="font-bold text-white text-lg">
                  {currentUser.username}
                </h2>
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                  <p className="text-xs text-blue-100">Active now</p>
                </div>
              </div>
            </div>
            <button className="p-2 hover:bg-white/20 rounded-lg transition-colors">
              <MoreVertical className="text-white" size={20} />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="relative">
            <Search
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
              size={18}
            />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none text-sm"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Active Users */}
          <div className="p-4">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 px-2">
              Active Users ({filteredUsers.length})
            </h3>
            <div className="space-y-1">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => (
                  <div
                    key={user.id}
                    className="flex items-center p-3 hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 rounded-xl cursor-pointer transition-all group"
                    onClick={() => handleUserClick(user)}
                  >
                    <div className="relative">
                      <div
                        className={`w-11 h-11 rounded-full ${getAvatarColor(
                          user.id
                        )} flex items-center justify-center text-white font-semibold shadow-md`}
                      >
                        {getInitials(user.username)}
                      </div>
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                    </div>
                    <div className="ml-3 flex-1">
                      <span className="font-medium text-gray-800 group-hover:text-blue-600 transition-colors">
                        {user.username}
                      </span>
                      <p className="text-xs text-gray-500">Click to chat</p>
                    </div>
                  </div>
                ))
              ) : (
                <p className="text-sm text-gray-500 p-3 text-center">
                  No users found
                </p>
              )}
            </div>
          </div>

          {/* Chats List */}
          <div className="p-4 border-t border-gray-200">
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3 px-2">
              Messages ({filteredChats.length})
            </h3>
            <div className="space-y-1">
              {filteredChats.map((chat) => {
                const otherUser = getOtherUser(chat);
                const isSelected = selectedChat?.id === chat.id;
                return (
                  <div
                    key={chat.id}
                    className={`flex items-center p-3 rounded-xl cursor-pointer transition-all ${
                      isSelected
                        ? "bg-gradient-to-r from-blue-500 to-indigo-500 shadow-lg"
                        : "hover:bg-gray-50"
                    }`}
                    onClick={() => handleChatClick(chat)}
                  >
                    <div className="relative">
                      <div
                        className={`w-11 h-11 rounded-full ${
                          isSelected
                            ? "bg-white/20"
                            : getAvatarColor(otherUser?.id || 0)
                        } flex items-center justify-center ${
                          isSelected ? "text-white" : "text-white"
                        } font-semibold shadow-md`}
                      >
                        {getInitials(otherUser?.username || "?")}
                      </div>
                      <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                    </div>
                    <div className="ml-3 flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <p
                          className={`font-semibold truncate ${
                            isSelected ? "text-white" : "text-gray-800"
                          }`}
                        >
                          {otherUser?.username || "Unknown User"}
                        </p>
                        <CheckCheck
                          className={`${
                            isSelected ? "text-white" : "text-blue-600"
                          }`}
                          size={14}
                        />
                      </div>
                      <p
                        className={`text-xs truncate ${
                          isSelected ? "text-white/90" : "text-gray-500"
                        }`}
                      >
                        {chat.lastMsg}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Chat Window */}
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="bg-white border-b border-gray-200 p-4 shadow-sm">
          {selectedChat ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <div className="relative">
                  <div
                    className={`w-11 h-11 rounded-full ${getAvatarColor(
                      getOtherUser(selectedChat)?.id || 0
                    )} flex items-center justify-center text-white font-semibold shadow-md`}
                  >
                    {getInitials(getOtherUser(selectedChat)?.username || "?")}
                  </div>
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                </div>
                <div className="ml-3">
                  <h2 className="font-bold text-gray-800 text-lg">
                    {getOtherUser(selectedChat)?.username || "Unknown User"}
                  </h2>
                  <p className="text-xs text-green-600 font-medium">
                    Active now
                  </p>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <Search size={20} className="text-gray-600" />
                </button>
                <button className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <MoreVertical size={20} className="text-gray-600" />
                </button>
              </div>
            </div>
          ) : (
            <h2 className="font-semibold text-lg text-gray-400 text-center">
              Select a conversation to start messaging
            </h2>
          )}
        </div>

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gradient-to-b from-gray-50 to-white">
          {!selectedChat ? (
            <div className="flex flex-col items-center justify-center h-full">
              <div className="w-32 h-32 bg-gradient-to-br from-blue-100 to-indigo-100 rounded-full flex items-center justify-center mb-6">
                <Send size={48} className="text-blue-600" />
              </div>
              <p className="text-xl font-semibold text-gray-700 mb-2">
                Welcome to Chat
              </p>
              <p className="text-gray-500 text-center max-w-md">
                Select a user or conversation from the sidebar to start
                messaging
              </p>
            </div>
          ) : isLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-600 border-t-transparent"></div>
            </div>
          ) : (
            <>
              {messages.map((msg, index) => {
                const isSentByCurrentUser = msg.senderId === currentUser.id;
                const showAvatar =
                  index === 0 || messages[index - 1].senderId !== msg.senderId;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-end space-x-2 ${
                      isSentByCurrentUser ? "justify-end" : "justify-start"
                    }`}
                  >
                    {!isSentByCurrentUser && (
                      <div
                        className={`w-8 h-8 rounded-full ${
                          showAvatar
                            ? getAvatarColor(msg.senderId)
                            : "bg-transparent"
                        } flex items-center justify-center text-white text-xs font-semibold flex-shrink-0`}
                      >
                        {showAvatar && getInitials(msg.sender.username)}
                      </div>
                    )}
                    <div
                      className={`max-w-md px-4 py-2.5 rounded-2xl break-words shadow-sm ${
                        isSentByCurrentUser
                          ? "bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-br-sm"
                          : "bg-white border border-gray-200 text-gray-800 rounded-bl-sm"
                      }`}
                    >
                      {msg.content && (
                        <p className="leading-relaxed">{msg.content}</p>
                      )}
                      {msg.image && (
                        <img
                          src={msg.image}
                          alt="sent image"
                          className="mt-2 max-w-full rounded-lg"
                        />
                      )}
                      <div
                        className={`flex items-center justify-end mt-1 space-x-1 ${
                          isSentByCurrentUser
                            ? "text-white/80"
                            : "text-gray-400"
                        }`}
                      >
                        <p className="text-xs">
                          {msg.createdAt &&
                          !isNaN(new Date(msg.createdAt).getTime())
                            ? new Date(msg.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Sending..."}
                        </p>
                        {isSentByCurrentUser && <CheckCheck size={14} />}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </>
          )}
        </div>

        {/* Image Preview */}
        {imagePreview && (
          <div className="px-6 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 border-t border-gray-200">
            <div className="flex items-center space-x-3 bg-white p-3 rounded-xl shadow-sm">
              <img
                src={imagePreview}
                alt="preview"
                className="h-16 w-16 object-cover rounded-lg border-2 border-gray-200"
              />
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-700">
                  Image ready to send
                </p>
                <p className="text-xs text-gray-500">{imageFile?.name}</p>
              </div>
              <button
                onClick={() => {
                  setImageFile(null);
                  setImagePreview(null);
                }}
                className="p-2 hover:bg-red-50 rounded-lg transition-colors group"
              >
                <X
                  size={18}
                  className="text-red-600 group-hover:text-red-700"
                />
              </button>
            </div>
          </div>
        )}

        {/* Message Input */}
        {selectedChat && (
          <div className="p-4 bg-white border-t border-gray-200">
            <div className="flex items-end space-x-3">
              <div className="flex space-x-2">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3 hover:bg-gray-100 rounded-xl transition-colors group"
                  title="Attach image"
                >
                  <Paperclip
                    size={20}
                    className="text-gray-600 group-hover:text-blue-600 transition-colors"
                  />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </div>

              <div className="flex-1 relative">
                <textarea
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  rows={1}
                  className="w-full px-4 py-3 pr-12 border-2 border-gray-200 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none resize-none"
                  style={{ minHeight: "48px", maxHeight: "120px" }}
                />
              </div>

              <button
                onClick={handleSendMessage}
                disabled={isLoading || (newMessage.trim() === "" && !imageFile)}
                className={`p-3 rounded-xl text-white transition-all transform ${
                  isLoading || (newMessage.trim() === "" && !imageFile)
                    ? "bg-gray-300 cursor-not-allowed"
                    : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 hover:scale-105 active:scale-95 shadow-lg"
                }`}
                title="Send message"
              >
                <Send size={20} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
