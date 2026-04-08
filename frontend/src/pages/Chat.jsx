import { useEffect, useState, useRef } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import useAuthStore from '../store/useAuthStore';
import { Send, LogOut, MoreVertical, Paperclip, Smile, Search, UserPlus, UserCheck, UserX } from 'lucide-react';

const SOCKET_URL = 'http://localhost:5000';

const Chat = () => {
  const { user, logout } = useAuthStore();
  const [socket, setSocket] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeChat, setActiveChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    const newSocket = io(SOCKET_URL);
    setSocket(newSocket);
    newSocket.emit('setup', user._id);
    // Fetch conversations (dummy logic if backend empty)
    fetchConversations();
    return () => newSocket.close();
  }, []);

  useEffect(() => {
    if (!socket) return;
    
    const handleReceiveMessage = (newMessage) => {
      if (activeChat && activeChat._id === newMessage.conversationId) {
        setMessages(prev => [...prev, newMessage]);
      } else {
        fetchConversations();
      }
    };

    socket.on('receiveMessage', handleReceiveMessage);
    return () => socket.off('receiveMessage', handleReceiveMessage);
  }, [socket, activeChat]);

  useEffect(() => {
    if (!activeChat || activeChat.status === 'pending') return;
    
    const fetchMessages = async () => {
      try {
        const res = await axios.get(`http://localhost:5000/api/chat/${activeChat._id}/messages`, {
          headers: { Authorization: `Bearer ${user.token}` }
        });
        setMessages(res.data);
      } catch (err) {
        console.log(err);
      }
    };
    fetchMessages();
  }, [activeChat]);

  const fetchConversations = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/chat/conversations', {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setConversations(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  const handleSearch = async (e) => {
    const query = e.target.value;
    setSearchQuery(query);
    if (!query.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const res = await axios.get(`http://localhost:5000/api/users/search?query=${query}`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setSearchResults(res.data);
    } catch (err) {
      console.log(err);
    }
  };

  const startConversation = async (userId) => {
    try {
      const res = await axios.post('http://localhost:5000/api/chat', { userId }, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setActiveChat(res.data);
      setSearchQuery('');
      setSearchResults([]);
      fetchConversations(); // refresh list
    } catch (err) {
      console.log(err);
    }
  };

  const acceptRequest = async () => {
    try {
      const res = await axios.put(`http://localhost:5000/api/chat/${activeChat._id}/accept`, {}, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setActiveChat(res.data);
      fetchConversations();
    } catch (err) {
      console.log(err);
    }
  };

  const rejectRequest = async () => {
    try {
      await axios.delete(`http://localhost:5000/api/chat/${activeChat._id}/reject`, {
        headers: { Authorization: `Bearer ${user.token}` }
      });
      setActiveChat(null);
      fetchConversations();
    } catch (err) {
      console.log(err);
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeChat) return;

    const msg = { text: newMessage, sender: user._id, conversationId: activeChat._id };
    socket.emit('sendMessage', msg);
    
    // Optimistic update
    setMessages(prev => [...prev, { ...msg, _id: Date.now(), createdAt: new Date() }]);
    setNewMessage('');
  };

  return (
    <div className="flex h-screen bg-slate-950 font-sans text-slate-200 overflow-hidden">
      {/* Sidebar / Contacts */}
      <div className="w-80 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800">
          <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-indigo-400">EchoFlux</h2>
          <button onClick={logout} className="p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition-colors">
            <LogOut className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-4 border-b border-slate-800">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search users..." 
              value={searchQuery}
              onChange={handleSearch}
              className="w-full bg-slate-800 border border-slate-700/50 rounded-lg py-2 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/50 text-slate-200 placeholder-slate-500 transition-all"
            />
          </div>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {searchQuery ? (
            searchResults.length === 0 ? (
              <div className="text-slate-500 text-center py-8 text-sm">No users found</div>
            ) : (
              searchResults.map(u => (
                <div 
                  key={u._id} 
                  onClick={() => startConversation(u._id)}
                  className="p-3 rounded-xl cursor-pointer hover:bg-slate-800/50 transition-all flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300 font-bold text-sm shadow-md">
                    {u.username.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-slate-200 truncate">{u.username}</h3>
                    <p className="text-xs text-slate-400 truncate">{u.email}</p>
                  </div>
                  <UserPlus className="w-4 h-4 text-indigo-400" />
                </div>
              ))
            )
          ) : (
            conversations.length === 0 ? (
              <div className="text-slate-500 text-center py-8 text-sm">No conversations yet.<br/>Search users to start chatting!</div>
            ) : (
              conversations.map(chat => (
                <div 
                  key={chat._id} 
                  onClick={() => setActiveChat(chat)}
                  className={`p-3 rounded-xl cursor-pointer transition-all flex items-center gap-3 ${activeChat?._id === chat._id ? 'bg-indigo-600/20 shadow-inner' : 'hover:bg-slate-800/50'}`}
                >
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                    {chat.isGroupChat ? 'G' : chat.participants.find(p => p._id !== user._id)?.username.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-0.5">
                      <h3 className="font-medium text-slate-200 truncate">
                        {chat.isGroupChat ? chat.groupName : chat.participants.find(p => p._id !== user._id)?.username}
                      </h3>
                      <span className="text-xs text-slate-500">12:30</span>
                    </div>
                    <p className="text-xs text-slate-400 truncate">{chat.latestMessage?.text || 'Start chatting'}</p>
                  </div>
                </div>
              ))
            )
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col bg-[url('https://www.transparenttextures.com/patterns/dark-matter.png')] relative">
        {activeChat ? (
          <>
            {/* Header */}
            <div className="h-16 bg-slate-900/80 backdrop-blur-md border-b border-slate-800 flex items-center justify-between px-6 z-10 w-full relative">
              <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-sm shadow-md">
                  {activeChat.isGroupChat ? 'G' : activeChat.participants.find(p => p._id !== user._id)?.username.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h3 className="font-semibold text-white">
                    {activeChat.isGroupChat ? activeChat.groupName : activeChat.participants.find(p => p._id !== user._id)?.username}
                  </h3>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-green-500"></div>
                    <span className="text-xs text-slate-400">Online</span>
                  </div>
                </div>
              </div>
              <button className="text-slate-400 hover:text-white p-2 rounded-full hover:bg-slate-800">
                <MoreVertical className="w-5 h-5" />
              </button>
            </div>

            {activeChat.status === 'pending' ? (
              <div className="flex-1 flex flex-col items-center justify-center bg-slate-900/50 backdrop-blur-sm z-10 w-full relative">
                <div className="bg-slate-800/80 p-8 rounded-2xl border border-slate-700 shadow-2xl flex flex-col items-center max-w-sm text-center">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-br from-indigo-500 to-purple-500 flex items-center justify-center text-white font-bold text-2xl shadow-lg mb-6">
                    {activeChat.participants.find(p => p._id !== user._id)?.username.charAt(0).toUpperCase()}
                  </div>
                  <h3 className="text-xl font-semibold text-white mb-2">{activeChat.participants.find(p => p._id !== user._id)?.username}</h3>
                  
                  {activeChat.initiator === user._id ? (
                    <p className="text-slate-400 text-sm">Connection request sent. Waiting for them to accept.</p>
                  ) : (
                    <>
                      <p className="text-slate-400 text-sm mb-6">Wants to connect and chat with you.</p>
                      <div className="flex gap-4">
                        <button onClick={rejectRequest} className="px-6 py-2 rounded-xl border border-rose-500/50 text-rose-400 hover:bg-rose-500/10 transition-all font-medium flex items-center gap-2">
                          <UserX className="w-4 h-4" /> Reject
                        </button>
                        <button onClick={acceptRequest} className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/25 transition-all font-medium flex items-center gap-2">
                          <UserCheck className="w-4 h-4" /> Accept
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <>
                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6 scroll-smooth z-0 relative">
                  {messages.map((m, i) => {
                    const senderId = typeof m.sender === 'object' ? m.sender._id : m.sender;
                    const isMine = senderId === user._id;
                    return (
                      <div key={i} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] px-5 py-3 rounded-2xl shadow-sm ${
                          isMine 
                            ? 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white rounded-br-sm' 
                            : 'bg-slate-800 text-slate-100 rounded-bl-sm border border-slate-700'
                        }`}>
                          <p className="text-[15px] leading-relaxed">{m.text}</p>
                          <span className={`text-[10px] mt-1.5 block ${isMine ? 'text-indigo-200 text-right' : 'text-slate-500'}`}>
                            {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Input */}
                <div className="p-4 bg-slate-900 border-t border-slate-800 z-10 w-full relative">
                  <form onSubmit={sendMessage} className="flex items-center bg-slate-800/50 border border-slate-700/50 rounded-full p-1 pl-4 pr-1 focus-within:ring-2 focus-within:ring-indigo-500/50 focus-within:border-indigo-500/50 transition-all">
                    <button type="button" className="text-slate-400 hover:text-indigo-400 transition-colors p-2">
                      <Smile className="w-5 h-5" />
                    </button>
                    <button type="button" className="text-slate-400 hover:text-indigo-400 transition-colors p-2 mr-2">
                      <Paperclip className="w-5 h-5" />
                    </button>
                    <input
                      type="text"
                      value={newMessage}
                      onChange={e => setNewMessage(e.target.value)}
                      placeholder="Type a message..."
                      className="flex-1 bg-transparent border-none text-slate-200 focus:outline-none focus:ring-0 placeholder-slate-500 text-[15px] py-3"
                    />
                    <button 
                      type="submit" 
                      disabled={!newMessage.trim()}
                      className="bg-indigo-600 hover:bg-indigo-500 text-white p-2.5 rounded-full shadow-lg shadow-indigo-500/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed group ml-2"
                    >
                      <Send className="w-5 h-5 ml-0.5 group-hover:-mt-1 group-hover:ml-1.5 transition-all" />
                    </button>
                  </form>
                </div>
              </>
            )}
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center opacity-70">
            <div className="w-24 h-24 bg-gradient-to-tr from-indigo-500/20 to-blue-500/20 rounded-full flex items-center justify-center mb-6 shadow-[0_0_50px_rgba(79,70,229,0.1)]">
              <Send className="w-10 h-10 text-indigo-400 ml-1" />
            </div>
            <h2 className="text-2xl font-semibold text-white">Welcome to EchoFlux</h2>
            <p className="text-slate-400 mt-2 max-w-sm text-center">Select a conversation or start a new one to begin messaging.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Chat;
