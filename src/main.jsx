import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Enviar from './pages/Enviar'
import Tv from './pages/Tv'
import Admin from './pages/Admin'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Routes>
      <Route path="/enviar" element={<Enviar />} />
      <Route path="/tv" element={<Tv />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="*" element={<Navigate to="/enviar" replace />} />
    </Routes>
  </BrowserRouter>
)
