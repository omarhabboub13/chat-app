// User Types
export interface User {
  id: number;
  email: string;
  username: string;
  pass: string;
}

// User without password (for frontend display)
export interface UserPublic {
  id: number;
  email: string;
  username: string;
}

// Create User DTO (matches your CreateUserDto)
export interface CreateUserDto {
  email: string;
  username: string;
  pass: string;
}

// Update User DTO (partial of CreateUserDto)
export interface UpdateUserDto {
  email?: string;
  username?: string;
  pass?: string;
}

// Message Types
export interface Message {
  id: number;
  senderId: number;
  receiverId: number;
  chatId: number;
  content: string;
  createdAt: string; // ISO date string
  image?: string;
}

// Message with populated relations (if your backend returns them)
export interface MessageWithRelations extends Message {
  sender: UserPublic;
  receiver: UserPublic;
  chat: Chat;
}

// Create Message DTO (matches your CreateMessageDto)
export interface CreateMessageDto {
  senderId: number;
  receiverId: number;
  chatId: number;
  content: string;
}

// Chat Types
export interface Chat {
  id: number;
  user1Id: number;
  user2Id: number;
  lastMsg?: string;
}

// Chat with populated relations (if your backend returns them)
export interface ChatWithRelations extends Chat {
  user1: UserPublic;
  user2: UserPublic;
  messages: Message[];
}

// Create Chat DTO (matches your CreateChatDto)
export interface CreateChatDto {
  user1Id: number;
  user2Id: number;
  lastMsg?: string;
}

// API Response Types
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

// Error Response Type
export interface ApiError {
  message: string;
  error?: string;
  statusCode: number;
}

// Authentication Types (for future implementation)
export interface LoginDto {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: UserPublic;
  token?: string; // JWT token if you implement authentication
}

// Frontend State Types
export interface LoginForm {
  email: string;
  password: string;
}

export interface RegisterForm {
  email: string;
  username: string;
  password: string;
}

export interface ChatState {
  user: UserPublic | null;
  users: UserPublic[];
  chats: Chat[];
  selectedChat: Chat | null;
  messages: Message[];
  loading: boolean;
  error: string;
}

// Utility Types
export type UserId = number;
export type ChatId = number;
export type MessageId = number;

// Query Parameters Types (for API endpoints)
export interface FindChatBetweenUsersQuery {
  user1Id: string;
  user2Id: string;
}

// Pagination Types (if you implement pagination)
export interface PaginationQuery {
  page?: number;
  limit?: number;
  offset?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasNext: boolean;
  hasPrev: boolean;
}
