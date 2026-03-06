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
