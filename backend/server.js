const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config({
  debug:true
});

const app = express();
const server = http.createServer(app);

// Middlewares
app.use(cors());
app.use(express.json());

// Socket.io setup
const io = new Server(server, {
  cors: {
    origin: '*', // Adjust to frontend URL later
    methods: ['GET', 'POST']
  }
});

// Database connection
mongoose.connect(process.env.MONGODB_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/users', require('./routes/user'));

// Socket.io implementation
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);

  socket.on('setup', (userId) => {
    socket.join(userId);
  });

  socket.on('sendMessage', async (msgData) => {
    try {
      const Message = require('./models/Message');
      const Conversation = require('./models/Conversation');
      
      let newMessage = await Message.create(msgData);
      newMessage = await newMessage.populate('sender', 'username');

      await Conversation.findByIdAndUpdate(msgData.conversationId, { latestMessage: newMessage._id });

      const chat = await Conversation.findById(msgData.conversationId);
      
      chat.participants.forEach(user => {
        if (user.toString() === msgData.sender.toString()) return;
        socket.in(user.toString()).emit('receiveMessage', newMessage);
      });
    } catch (err) {
      console.log(err);
    }
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
