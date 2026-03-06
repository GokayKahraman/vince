import { Injectable } from '@nestjs/common';

@Injectable()
export class PresenceService {
  private readonly onlineUsers = new Set<string>();

  addUser(userId: string) {
    this.onlineUsers.add(userId);
  }

  removeUser(userId: string) {
    this.onlineUsers.delete(userId);
  }

  isOnline(userId: string): boolean {
    return this.onlineUsers.has(userId);
  }

  filterOnline(userIds: string[]): Set<string> {
    return new Set(userIds.filter((id) => this.onlineUsers.has(id)));
  }
}
