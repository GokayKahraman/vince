export interface User {
  id: string;
  email: string;
  username: string;
  avatarUrl: string | null;
}

export interface AuthResponse {
  access_token: string;
  user: User;
}

export interface Server {
  id: string;
  name: string;
  imageUrl: string | null;
  ownerId: string;
  createdAt: string;
  role?: string;
  memberCount?: number;
  channels?: Channel[];
}

export interface Channel {
  id: string;
  serverId: string;
  name: string;
  type: string;
  createdAt: string;
}

export interface Attachment {
  id: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  url: string;
}

export interface Message {
  id: string;
  channelId: string;
  authorId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  attachments?: Attachment[];
}

export interface ServerMember {
  id: string;
  username: string;
  avatarUrl: string | null;
  role: string;
  online: boolean;
}

export interface MessagesResponse {
  items: Message[];
  nextCursor?: string;
  hasMore: boolean;
}

export interface FriendUser {
  id: string;
  username: string;
  avatarUrl: string | null;
  email?: string;
  online?: boolean;
}

export interface Friend {
  id: string;
  username: string;
  avatarUrl: string | null;
  online: boolean;
  friendshipId: string;
  friendsSince: string;
}

export interface FriendRequestItem {
  id: string;
  createdAt: string;
  user: FriendUser;
}

export interface FriendRequestsResponse {
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
}

export interface DmMessage {
  id: string;
  conversationId: string;
  authorId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  author?: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}

export interface DmMessagesResponse {
  items: DmMessage[];
  nextCursor?: string;
  hasMore: boolean;
}

export interface DmConversation {
  id: string;
  lastMessageAt: string;
  peer: {
    id: string;
    username: string;
    avatarUrl: string | null;
  } | null;
  lastMessage?: DmMessage | null;
}
