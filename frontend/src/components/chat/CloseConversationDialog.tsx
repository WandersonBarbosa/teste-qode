import React, { useState } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Rating,
  Typography,
  Box,
} from '@mui/material';
import { useForm } from 'react-hook-form';

import { useAppDispatch } from '@/hooks/redux.hooks';
import { closeConversation } from '@/store/chat.slice';
import type { CloseConversationForm } from '@/types';

interface CloseConversationDialogProps {
  open: boolean;
  onClose: () => void;
  conversationId: string;
}

const CloseConversationDialog: React.FC<CloseConversationDialogProps> = ({
  open,
  onClose,
  conversationId,
}) => {
  const dispatch = useAppDispatch();
  const [rating, setRating] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CloseConversationForm>();

  const onSubmit = async (data: CloseConversationForm) => {
    setIsSubmitting(true);
    
    try {
      await dispatch(closeConversation({
        conversationId,
        rating: rating || undefined,
        feedback: data.feedback || undefined,
      }));
      
      handleClose();
    } catch (error) {
      console.error('Error closing conversation:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    reset();
    setRating(null);
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>
        Finalizar Conversa
      </DialogTitle>

      <DialogContent>
        <Box component="form" onSubmit={handleSubmit(onSubmit)}>
          <Typography variant="body1" gutterBottom>
            Você tem certeza que deseja finalizar esta conversa?
          </Typography>

          <Box sx={{ my: 3 }}>
            <Typography component="legend" gutterBottom>
              Avaliação do atendimento (opcional):
            </Typography>
            <Rating
              value={rating}
              onChange={(_, newValue) => setRating(newValue)}
              size="large"
            />
          </Box>

          <TextField
            {...register('feedback')}
            fullWidth
            multiline
            rows={4}
            label="Comentários adicionais (opcional)"
            placeholder="Adicione comentários sobre o atendimento..."
            sx={{ mt: 2 }}
          />
        </Box>
      </DialogContent>

      <DialogActions>
        <Button onClick={handleClose} disabled={isSubmitting}>
          Cancelar
        </Button>
        
        <Button
          variant="contained"
          color="primary"
          onClick={handleSubmit(onSubmit)}
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Finalizando...' : 'Finalizar Conversa'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CloseConversationDialog;