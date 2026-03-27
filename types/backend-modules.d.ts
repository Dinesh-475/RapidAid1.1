declare module 'cors' {
  const cors: any
  export default cors
}

declare module 'socket.io' {
  export class Server {
    constructor(...args: any[])
    to(room: string): {
      emit(event: string, payload?: any): void
    }
    on(event: string, listener: (...args: any[]) => void): void
  }
}
