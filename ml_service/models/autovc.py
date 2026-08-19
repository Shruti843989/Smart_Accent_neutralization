import torch
import torch.nn as nn
import torch.nn.functional as F

class ConvNorm(nn.Module):
    def __init__(self, in_channels, out_channels, kernel_size=1, stride=1,
                 padding=None, dilation=1, bias=True, w_init_gain='linear'):
        super(ConvNorm, self).__init__()
        if padding is None:
            assert(kernel_size % 2 == 1)
            padding = int(dilation * (kernel_size - 1) / 2)

        self.conv = nn.Conv1d(in_channels, out_channels,
                              kernel_size=kernel_size, stride=stride,
                              padding=padding, dilation=dilation,
                              bias=bias)

    def forward(self, signal):
        return self.conv(signal)

class Encoder(nn.Module):
    """AutoVC Content Encoder with information bottleneck"""
    def __init__(self, dim_neck=32, dim_emb=256, dim_pre=512, freq=16):
        super(Encoder, self).__init__()
        self.dim_neck = dim_neck
        self.freq = freq
        
        convs = []
        for i in range(3):
            conv = nn.Sequential(
                ConvNorm(80 + dim_emb if i==0 else 512,
                         512,
                         kernel_size=5, stride=1,
                         padding=2,
                         w_init_gain='relu'),
                nn.BatchNorm1d(512)
            )
            convs.append(conv)
        self.convs = nn.ModuleList(convs)
        
        self.lstm = nn.LSTM(512, dim_neck, batch_first=True, bidirectional=True)
        
    def forward(self, x, c_org):
        # x shape: (batch, mels, time)
        # c_org shape: (batch, dim_emb)
        c_org_expanded = c_org.unsqueeze(-1).expand(-1, -1, x.size(-1))
        x = torch.cat((x, c_org_expanded), dim=1)
        
        for conv in self.convs:
            x = F.relu(conv(x))
            
        x = x.transpose(1, 2)
        outputs, _ = self.lstm(x)
        
        # Downsampling for information bottleneck
        out_forward = outputs[:, :, :self.dim_neck]
        out_backward = outputs[:, :, self.dim_neck:]
        
        codes = []
        for i in range(0, outputs.size(1), self.freq):
            codes.append(torch.cat((out_forward[:, i+self.freq-1, :], out_backward[:, i, :]), dim=-1))
            
        return codes

class Decoder(nn.Module):
    """AutoVC Spectrogram Decoder"""
    def __init__(self, dim_neck=32, dim_emb=256, dim_pre=512):
        super(Decoder, self).__init__()
        
        self.lstm1 = nn.LSTM(dim_neck*2 + dim_emb, dim_pre, 1, batch_first=True)
        
        convs = []
        for i in range(3):
            conv = nn.Sequential(
                ConvNorm(dim_pre,
                         dim_pre,
                         kernel_size=5, stride=1,
                         padding=2,
                         w_init_gain='relu'),
                nn.BatchNorm1d(dim_pre)
            )
            convs.append(conv)
        self.convs = nn.ModuleList(convs)
        
        self.lstm2 = nn.LSTM(dim_pre, 1024, 2, batch_first=True)
        self.linear_projection = ConvNorm(1024, 80, kernel_size=1, bias=True)
        
    def forward(self, x):
        # x shape: (batch, time, dim_neck*2 + dim_emb)
        x, _ = self.lstm1(x)
        x = x.transpose(1, 2)
        
        for conv in self.convs:
            x = F.relu(conv(x))
            
        x = x.transpose(1, 2)
        x, _ = self.lstm2(x)
        x = x.transpose(1, 2)
        
        decoder_output = self.linear_projection(x)
        return decoder_output

class Postnet(nn.Module):
    """AutoVC Postnet for refining mel-spectrograms"""
    def __init__(self):
        super(Postnet, self).__init__()
        self.convs = nn.ModuleList()
        self.convs.append(
            nn.Sequential(
                ConvNorm(80, 512, kernel_size=5, stride=1, padding=2, w_init_gain='tanh'),
                nn.BatchNorm1d(512)
            )
        )
        for i in range(1, 4):
            self.convs.append(
                nn.Sequential(
                    ConvNorm(512, 512, kernel_size=5, stride=1, padding=2, w_init_gain='tanh'),
                    nn.BatchNorm1d(512)
                )
            )
        self.convs.append(
            nn.Sequential(
                ConvNorm(512, 80, kernel_size=5, stride=1, padding=2, w_init_gain='linear'),
                nn.BatchNorm1d(80)
            )
        )

    def forward(self, x):
        for i in range(len(self.convs) - 1):
            x = torch.tanh(self.convs[i](x))
        x = self.convs[-1](x)
        return x

class AutoVCGenerator(nn.Module):
    """
    AutoVC Voice Conversion Model Architecture
    Disentangles content and speaker identity, allowing continuous accent/speaker interpolation.
    """
    def __init__(self, dim_neck=32, dim_emb=256, dim_pre=512, freq=16):
        super(AutoVCGenerator, self).__init__()
        self.encoder = Encoder(dim_neck, dim_emb, dim_pre, freq)
        self.decoder = Decoder(dim_neck, dim_emb, dim_pre)
        self.postnet = Postnet()
        self.freq = freq
        
    def forward(self, x, c_org, c_trg):
        # Encoder forward pass
        codes = self.encoder(x, c_org)
        
        # Upsampling codes
        tmp = []
        for code in codes:
            tmp.append(code.unsqueeze(1).expand(-1, self.freq, -1))
        code_upsampled = torch.cat(tmp, dim=1)
        
        # Match time dimension with input x
        time_len = x.size(-1)
        if code_upsampled.size(1) < time_len:
            pad = time_len - code_upsampled.size(1)
            code_upsampled = F.pad(code_upsampled, (0, 0, 0, pad))
        elif code_upsampled.size(1) > time_len:
            code_upsampled = code_upsampled[:, :time_len, :]
            
        # Target speaker / interpolated accent embedding concatenation
        c_trg_expanded = c_trg.unsqueeze(1).expand(-1, time_len, -1)
        encoder_outputs = torch.cat((code_upsampled, c_trg_expanded), dim=-1)
        
        # Decoder forward pass
        mel_outputs = self.decoder(encoder_outputs)
        
        # Postnet refinement
        mel_outputs_post = mel_outputs + self.postnet(mel_outputs)
        
        return mel_outputs, mel_outputs_post, codes
