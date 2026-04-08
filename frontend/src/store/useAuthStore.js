import { create } from 'zustand';
import axios from 'axios';

const useAuthStore = create((set) => ({
  user: JSON.parse(localStorage.getItem('user')) || null,
  login: async (email, password) => {
    try {
      const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
      localStorage.setItem('user', JSON.stringify(res.data));
      set({ user: res.data });
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  },
  register: async (username, email, password) => {
    try {
      const res = await axios.post('http://localhost:5000/api/auth/register', { username, email, password });
      localStorage.setItem('user', JSON.stringify(res.data));
      set({ user: res.data });
      return true;
    } catch (error) {
      console.error(error);
      return false;
    }
  },
  logout: () => {
    localStorage.removeItem('user');
    set({ user: null });
  }
}));

export default useAuthStore;
