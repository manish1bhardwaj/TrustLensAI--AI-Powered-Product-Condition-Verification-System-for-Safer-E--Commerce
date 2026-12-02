import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <BrowserRouter>
            <AuthProvider>
                <App />
                <Toaster
                    position="top-center"
                    toastOptions={{
                        duration: 4000,
                        style: {
                            fontSize: '14px',
                            background: '#151a21',
                            color: '#e4e4e7',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: '12px',
                        },
                        success: { iconTheme: { primary: '#2dd4bf', secondary: '#07090c' } },
                        error: { iconTheme: { primary: '#fb7185', secondary: '#07090c' } },
                    }}
                />
            </AuthProvider>
        </BrowserRouter>
    </React.StrictMode>,
)
