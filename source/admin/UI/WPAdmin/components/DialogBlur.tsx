import CloseIcon from '@mui/icons-material/Close'
import { AppBar, Box, Dialog, DialogContent, IconButton, Toolbar, Typography, useMediaQuery, useTheme } from '@mui/material'
import { type SxProps, type Theme } from '@mui/system'
import React from 'react'

// Interface for the DialogBlur props
export interface DialogBlurProps {
  id?: string // The id of the dialog
  title: string // The title of the dialog
  open: boolean // Controls if the dialog is open or closed
  onClose: () => void // Function to call when the dialog requests to be closed
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' // Max width for the dialog
  breakpoints?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' // Breakpoint at which the dialog switches to fullScreen
  useAppBar?: boolean // If true, uses the AppBar design for the dialog
  forceFullscreen?: boolean | null // Forces fullscreen mode if true
  children: React.ReactNode // Children to render inside the dialog
  centerDialog?: boolean // If true, vertically centers the dialog
  sx?: SxProps<Theme> // Custom styles
  [key: string]: any // Any other props
}

/**
 * DialogBlur is a dialog component that applies a blur effect to the backdrop.
 * It can conditionally render an AppBar for the title and close action, and it becomes fullscreen based on specified breakpoints.
 *
 * @param {DialogBlurProps} props - Destructured props for the component.
 * @returns {JSX.Element} The DialogBlur component wrapped around the children content.
 *
 * @example
 * <DialogBlur
 *   title="Confirm Action"
 *   open={isOpen}
 *   onClose={handleClose}
 *   maxWidth="sm"
 *   forceFullscreen={false}
 *   useAppBar={true}
 * >
 *   <Typography variant="body1">Are you sure you want to perform this action?</Typography>
 *   <Button variant="contained" onClick={handleAction}>Yes, I'm sure</Button>
 * </DialogBlur>
 */
const DialogBlur = ({ id, title, open, onClose, maxWidth = 'md', breakpoints = 'sm', useAppBar = false, forceFullscreen = null, children, sx = {}, ...rest }: DialogBlurProps) => {
  const theme = useTheme()
  const fullScreen = useMediaQuery(theme.breakpoints.down(breakpoints))

  // @ts-ignore
  const handleClose = (event, reason: 'backdropClick' | 'escapeKeyDown'): void => {
    if (reason && reason !== 'backdropClick') {
      onClose()
    }
  }

  return (
    <Dialog
      fullScreen={forceFullscreen ?? fullScreen}
      fullWidth
      maxWidth={maxWidth}
      open={open}
      onClose={handleClose}
      disableScrollLock
      disableEnforceFocus
      hideBackdrop
      sx={{
        zIndex: 99999,
        '& .MuiDialog-container': {
          alignItems: 'flex-start'
        }
      }}
      slotProps={{
        paper: {
          sx: {
            backdropFilter: 'blur(20px)',
            WebkitBackdropFilter: 'blur(20px)',
            backgroundColor: "rgba(255, 255, 255, 0.8)",
            borderRadius: "16px",
            touchAction: 'none',
            ...sx
          }
        }
      }}
    >
      {forceFullscreen === true ? (
        <>
          {useAppBar && (
            <AppBar
              color="secondary"
              sx={{
                position: 'relative'
              }}
            >
              <Toolbar>
                <IconButton edge="start" color="inherit" onClick={onClose} aria-label="close" title="Close dialog" sx={{ ml: 2, flex: 1 }}>
                  <CloseIcon />
                </IconButton>
                <Typography variant="h6">{title}</Typography>
              </Toolbar>
            </AppBar>
          )}
          {children}
        </>
      ) : (
        <Box id={id}>
          <Toolbar disableGutters sx={{ minHeight: '0px!important', p: 1, pl: 2, pt: 2 }}>
            <Typography variant="h6">{title}</Typography>
            <Box sx={{ flexGrow: 1 }} />
            <IconButton onClick={onClose} title="Close dialog">
              <CloseIcon />
            </IconButton>
          </Toolbar>
          <DialogContent
            sx={{
              backgroundColor: 'transparent',
              pt: 0,
              ...sx
            }}
            {...rest}
          >
            <Box pt={1}>{children}</Box>
          </DialogContent>
        </Box>
      )}
    </Dialog>
  )
}

export default DialogBlur
