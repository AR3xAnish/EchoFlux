const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

// @route   GET /api/chat/conversations
router.get('/conversations', protect, async (req, res) => {
  try {
    const conversations = await Conversation.find({ participants: { $in: [req.user._id] } })
      .populate('participants', 'username email isOnline')
      .populate('latestMessage')
      .sort({ updatedAt: -1 });

    res.json(conversations);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   GET /api/chat/:conversationId/messages
router.get('/:conversationId/messages', protect, async (req, res) => {
  try {
    const messages = await Message.find({ conversationId: req.params.conversationId })
      .populate('sender', 'username')
      .sort({ createdAt: 1 });
      
    res.json(messages);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   POST /api/chat
// @desc    Create or grab existing conversation with a user
router.post('/', protect, async (req, res) => {
  try {
    const { userId } = req.body;

    // Check if conversation already exists
    let conversation = await Conversation.findOne({
      isGroupChat: false,
      participants: { $all: [req.user._id, userId] }
    }).populate('participants', 'username email isOnline');

    if (conversation) {
      return res.json(conversation);
    }

    // Create new conversation
    conversation = new Conversation({
      participants: [req.user._id, userId],
      isGroupChat: false,
      initiator: req.user._id,
      status: 'pending'
    });

    await conversation.save();
    
    conversation = await Conversation.findById(conversation._id).populate('participants', 'username email isOnline');
    
    res.json(conversation);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/chat/:conversationId/accept
router.put('/:conversationId/accept', protect, async (req, res) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.conversationId, participants: req.user._id },
      { status: 'active' },
      { new: true }
    ).populate('participants', 'username email isOnline');
    res.json(conversation);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/chat/:conversationId/reject
router.delete('/:conversationId/reject', protect, async (req, res) => {
  try {
    await Conversation.findOneAndDelete({
      _id: req.params.conversationId,
      participants: req.user._id
    });
    res.json({ message: 'Request rejected' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;
