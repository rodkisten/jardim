import { CloudSyncCenter } from '../../../components/CloudSyncCenter';
import { Button, Card, CardContent } from '@rodkisten/girassol/react';
import { Link } from '@tanstack/react-router';
export function PrivacySettings() {
 return (
        <div className="space-y-4">
          <CloudSyncCenter />
          <Card>
            <CardContent className="space-y-3">
              <h2 className="font-semibold">Conta</h2>
              <p className="text-sm text-muted-foreground">
                A sessão é gerenciada pelo servidor. Sair não apaga as memórias armazenadas neste
                dispositivo.
              </p>
              <form method="post" action="/auth/logout">
                <Button type="submit" variant="outline">
                  Sair da conta
                </Button>
              </form>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <Link to="/integrations" className="text-primary">
                Integrações externas
              </Link>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-3">
              <h2 className="font-semibold">Dados e sincronização</h2>
              <Link to="/vault" className="block text-primary">
                Cofre e backup criptografado
              </Link>
              <Link className="text-sm text-primary underline" to="/conflicts">
                Revisar conflitos
              </Link>
            </CardContent>
          </Card>
        </div>
 );
}
