import React, { useState, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Box,
  Typography,
  LinearProgress,
  Alert,
  IconButton,
  Grid,
  Card,
  CardContent,
} from '@mui/material';
import {
  CloudUpload as UploadIcon,
  Close as CloseIcon,
  Image as ImageIcon,
  Description as DocumentIcon,
  AudioFile as AudioIcon,
  VideoFile as VideoIcon,
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';

import { apiService } from '@/services/api.service';
import { socketService } from '@/services/socket.service';
import type { FileUpload } from '@/types';

interface FileUploadDialogProps {
  open: boolean;
  onClose: () => void;
  conversationId: string;
}

const FileUploadDialog: React.FC<FileUploadDialogProps> = ({
  open,
  onClose,
  conversationId,
}) => {
  const [uploads, setUploads] = useState<FileUpload[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxFileSize = 10 * 1024 * 1024; // 10MB
  const acceptedTypes = {
    'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.webp'],
    'application/pdf': ['.pdf'],
    'application/msword': ['.doc'],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
    'text/plain': ['.txt'],
    'audio/*': ['.mp3', '.wav', '.ogg', '.m4a'],
    'video/*': ['.mp4', '.webm', '.ogg'],
  };

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setError(null);
    
    if (rejectedFiles.length > 0) {
      const errors = rejectedFiles.map(file => 
        file.errors.map((error: any) => error.message).join(', ')
      );
      setError(`Arquivos rejeitados: ${errors.join('; ')}`);
    }

    const newUploads: FileUpload[] = acceptedFiles.map(file => ({
      file,
      progress: 0,
      status: 'pending',
    }));

    setUploads(prev => [...prev, ...newUploads]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: acceptedTypes,
    maxSize: maxFileSize,
    maxFiles: 5,
  });

  const getFileIcon = (file: File) => {
    if (file.type.startsWith('image/')) return <ImageIcon />;
    if (file.type.startsWith('audio/')) return <AudioIcon />;
    if (file.type.startsWith('video/')) return <VideoIcon />;
    return <DocumentIcon />;
  };

  const getMessageType = (file: File): 'image' | 'document' | 'audio' | 'video' => {
    if (file.type.startsWith('image/')) return 'image';
    if (file.type.startsWith('audio/')) return 'audio';
    if (file.type.startsWith('video/')) return 'video';
    return 'document';
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const removeFile = (index: number) => {
    setUploads(prev => prev.filter((_, i) => i !== index));
  };

  const uploadFiles = async () => {
    if (uploads.length === 0) return;

    setIsUploading(true);
    setError(null);

    try {
      for (let i = 0; i < uploads.length; i++) {
        const upload = uploads[i];
        
        if (upload.status !== 'pending') continue;

        // Update status to uploading
        setUploads(prev => 
          prev.map((u, idx) => 
            idx === i ? { ...u, status: 'uploading' } : u
          )
        );

        try {
          // Create FormData
          const formData = new FormData();
          formData.append('file', upload.file);
          formData.append('conversationId', conversationId);

          // Upload file
          const response = await apiService.postFormData<{ url: string }>('/api/messages/upload', formData);

          if (response.success && response.data) {
            // Update upload status
            setUploads(prev => 
              prev.map((u, idx) => 
                idx === i ? { 
                  ...u, 
                  status: 'completed', 
                  progress: 100,
                  url: response.data!.url 
                } : u
              )
            );

            // Send message via socket
            socketService.sendMessage({
              conversationId,
              content: `📎 ${upload.file.name}`,
              messageType: getMessageType(upload.file),
            });

          } else {
            throw new Error(response.error || 'Upload failed');
          }
        } catch (error) {
          // Update upload status to error
          setUploads(prev => 
            prev.map((u, idx) => 
              idx === i ? { 
                ...u, 
                status: 'error',
                error: error instanceof Error ? error.message : 'Upload failed'
              } : u
            )
          );
        }
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleClose = () => {
    if (!isUploading) {
      setUploads([]);
      setError(null);
      onClose();
    }
  };

  const canUpload = uploads.length > 0 && uploads.some(u => u.status === 'pending') && !isUploading;
  const allCompleted = uploads.length > 0 && uploads.every(u => u.status === 'completed');

  return (
    <Dialog 
      open={open} 
      onClose={handleClose}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6">Enviar Arquivos</Typography>
          <IconButton onClick={handleClose} disabled={isUploading}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {/* Drop Zone */}
        <Box
          {...getRootProps()}
          sx={{
            border: '2px dashed',
            borderColor: isDragActive ? 'primary.main' : 'grey.300',
            borderRadius: 2,
            p: 3,
            textAlign: 'center',
            cursor: 'pointer',
            bgcolor: isDragActive ? 'action.hover' : 'transparent',
            mb: 2,
          }}
        >
          <input {...getInputProps()} />
          <UploadIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
          <Typography variant="h6" gutterBottom>
            {isDragActive 
              ? 'Solte os arquivos aqui...'
              : 'Arraste arquivos aqui ou clique para selecionar'
            }
          </Typography>
          <Typography variant="body2" color="textSecondary">
            Suporte para imagens, documentos, áudio e vídeo (máx. 10MB cada)
          </Typography>
        </Box>

        {/* File List */}
        {uploads.length > 0 && (
          <Grid container spacing={2}>
            {uploads.map((upload, index) => (
              <Grid item xs={12} key={index}>
                <Card variant="outlined">
                  <CardContent sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                      <Box sx={{ color: 'text.secondary' }}>
                        {getFileIcon(upload.file)}
                      </Box>

                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" noWrap>
                          {upload.file.name}
                        </Typography>
                        <Typography variant="caption" color="textSecondary">
                          {formatFileSize(upload.file.size)}
                        </Typography>
                      </Box>

                      <Box sx={{ minWidth: 100 }}>
                        {upload.status === 'uploading' && (
                          <LinearProgress variant="determinate" value={upload.progress} />
                        )}
                        {upload.status === 'completed' && (
                          <Typography variant="caption" color="success.main">
                            ✓ Enviado
                          </Typography>
                        )}
                        {upload.status === 'error' && (
                          <Typography variant="caption" color="error.main">
                            ✗ Erro
                          </Typography>
                        )}
                        {upload.status === 'pending' && (
                          <Typography variant="caption" color="textSecondary">
                            Aguardando
                          </Typography>
                        )}
                      </Box>

                      {upload.status === 'pending' && !isUploading && (
                        <IconButton 
                          size="small" 
                          onClick={() => removeFile(index)}
                        >
                          <CloseIcon />
                        </IconButton>
                      )}
                    </Box>

                    {upload.error && (
                      <Alert severity="error" sx={{ mt: 1 }}>
                        {upload.error}
                      </Alert>
                    )}
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={isUploading}>
          {allCompleted ? 'Fechar' : 'Cancelar'}
        </Button>
        
        {canUpload && (
          <Button 
            variant="contained" 
            onClick={uploadFiles}
            disabled={isUploading}
          >
            Enviar Arquivos
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default FileUploadDialog;